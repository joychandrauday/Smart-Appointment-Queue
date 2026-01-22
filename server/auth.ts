import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User } from "@shared/schema";

const scryptAsync = promisify(scrypt);

// Setup session store
// Using MemoryStore for simplicity in this demo, but template uses connect-pg-simple usually. 
// We will use MemoryStore as per `npm install` list (memorystore is there).
import MemoryStore from "memorystore";
const SessionStore = MemoryStore(session);

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
    store: new SessionStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    }),
    cookie: {
        secure: app.get("env") === "production" 
    }
  };

  if (app.get("env") === "production") {
    app.set("trust proxy", 1);
  }

  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user) {
          return done(null, false, { message: "Incorrect username." });
        }
        
        // Compare hashed password
        // Format: salt:hash
        const [salt, key] = user.password.split(":");
        if (!salt || !key) {
            // Legacy/Plain text fallback (for demo simplicity if needed, but better to enforce hash)
            // But since we just created the table, no legacy.
            return done(null, false, { message: "Invalid password format." });
        }
        
        const hashedBuffer = (await scryptAsync(password, salt, 64)) as Buffer;
        const keyBuffer = Buffer.from(key, "hex");
        
        if (timingSafeEqual(hashedBuffer, keyBuffer)) {
            return done(null, user);
        } else {
            return done(null, false, { message: "Incorrect password." });
        }
      } catch (err) {
        return done(err);
      }
    }),
  );

  passport.serializeUser((user, done) => {
    done(null, (user as User).id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await storage.getUser(id as number);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const exists = await storage.getUserByUsername(req.body.username);
      if (exists) {
        return res.status(400).send("Username already exists");
      }

      const salt = randomBytes(16).toString("hex");
      const buf = (await scryptAsync(req.body.password, salt, 64)) as Buffer;
      const hashedPassword = `${salt}:${buf.toString("hex")}`;

      const user = await storage.createUser({
        ...req.body,
        password: hashedPassword,
        role: "user"
      });
      
      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json(user);
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/login", passport.authenticate("local"), (req, res) => {
    res.status(200).json(req.user);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });
}
