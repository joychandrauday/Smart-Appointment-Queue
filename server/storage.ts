import { 
  User, InsertUser, Staff, InsertStaff, Service, InsertService, 
  Appointment, Log, appointments, staff, services, logs, users 
} from "@shared/schema";
import { db } from "./db";
import { eq, and, isNull, desc, sql, gte, lt } from "drizzle-orm";

export interface IStorage {
  // Auth
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Staff
  getStaff(): Promise<(Staff & { appointmentCount?: number })[]>;
  getStaffById(id: number): Promise<Staff | undefined>;
  createStaff(staff: InsertStaff): Promise<Staff>;
  updateStaff(id: number, staff: Partial<InsertStaff>): Promise<Staff>;

  // Services
  getServices(): Promise<Service[]>;
  getServiceById(id: number): Promise<Service | undefined>;
  createService(service: InsertService): Promise<Service>;

  // Appointments
  getAppointments(): Promise<(Appointment & { staff: Staff | null, service: Service })[]>;
  getAppointment(id: number): Promise<Appointment | undefined>;
  createAppointment(appt: InsertAppointmentSchemaType): Promise<Appointment>;
  updateAppointment(id: number, appt: Partial<InsertAppointmentSchemaType>): Promise<Appointment>;
  
  // Logic
  getStaffAppointmentCount(staffId: number, date: Date): Promise<number>;
  checkStaffAvailability(staffId: number, date: Date, durationMinutes: number): Promise<boolean>;

  // Logs
  getLogs(): Promise<Log[]>;
  createLog(message: string): Promise<Log>;
}

// Helper type since we can't import generic inferred type easily in interface
type InsertAppointmentSchemaType = Omit<Appointment, "id" | "createdAt">;

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getStaff(): Promise<(Staff & { appointmentCount?: number })[]> {
    const allStaff = await db.select().from(staff);
    // In a real app, we'd join and count, but for simplicity we'll do it on request or basic fetch
    // For the "Daily Capacity" view, the frontend usually requests specific date stats
    // But here we return basic staff info. 
    // We can enhance this to return *today's* count if needed, but let's stick to basic for list.
    return allStaff;
  }

  async getStaffById(id: number): Promise<Staff | undefined> {
    const [s] = await db.select().from(staff).where(eq(staff.id, id));
    return s;
  }

  async createStaff(insertStaff: InsertStaff): Promise<Staff> {
    const [s] = await db.insert(staff).values(insertStaff).returning();
    return s;
  }

  async updateStaff(id: number, updates: Partial<InsertStaff>): Promise<Staff> {
    const [s] = await db.update(staff).set(updates).where(eq(staff.id, id)).returning();
    return s;
  }

  async getServices(): Promise<Service[]> {
    return await db.select().from(services);
  }

  async getServiceById(id: number): Promise<Service | undefined> {
    const [s] = await db.select().from(services).where(eq(services.id, id));
    return s;
  }

  async createService(insertService: InsertService): Promise<Service> {
    const [s] = await db.insert(services).values(insertService).returning();
    return s;
  }

  async getAppointments(): Promise<(Appointment & { staff: Staff | null, service: Service })[]> {
    // Join with staff and services
    const results = await db.query.appointments.findMany({
      with: {
        staff: true,
        service: true,
      },
      orderBy: desc(appointments.date),
    });
    return results;
  }

  async getAppointment(id: number): Promise<Appointment | undefined> {
    const [appt] = await db.select().from(appointments).where(eq(appointments.id, id));
    return appt;
  }

  async createAppointment(appt: InsertAppointmentSchemaType): Promise<Appointment> {
    const [newAppt] = await db.insert(appointments).values(appt).returning();
    return newAppt;
  }

  async updateAppointment(id: number, updates: Partial<InsertAppointmentSchemaType>): Promise<Appointment> {
    const [updated] = await db.update(appointments).set(updates).where(eq(appointments.id, id)).returning();
    return updated;
  }

  async getStaffAppointmentCount(staffId: number, date: Date): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(appointments)
      .where(
        and(
          eq(appointments.staffId, staffId),
          gte(appointments.date, startOfDay),
          lt(appointments.date, endOfDay),
          // Don't count cancelled
          sql`${appointments.status} != 'cancelled'`
        )
      );
    
    return Number(result[0]?.count || 0);
  }

  async checkStaffAvailability(staffId: number, date: Date, durationMinutes: number): Promise<boolean> {
    // Check for overlapping appointments
    // New appt: [start, end]
    // Existing: [start, end]
    // Overlap if: newStart < existingEnd AND newEnd > existingStart
    
    const start = new Date(date);
    const end = new Date(date.getTime() + durationMinutes * 60000);

    // Get all appointments for this staff on this day to check overlaps
    // This is a simple implementation. For high load, optimize query.
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const dayAppts = await db.query.appointments.findMany({
      where: and(
        eq(appointments.staffId, staffId),
        gte(appointments.date, startOfDay),
        lt(appointments.date, endOfDay),
        sql`${appointments.status} != 'cancelled'`
      ),
      with: {
        service: true
      }
    });

    for (const appt of dayAppts) {
      const apptStart = new Date(appt.date);
      const apptEnd = new Date(apptStart.getTime() + appt.service.duration * 60000);

      if (start < apptEnd && end > apptStart) {
        return false; // Overlap found
      }
    }

    return true;
  }

  async getLogs(): Promise<Log[]> {
    return await db.select().from(logs).orderBy(desc(logs.timestamp)).limit(50);
  }

  async createLog(message: string): Promise<Log> {
    const [log] = await db.insert(logs).values({ message }).returning();
    return log;
  }
}

export const storage = new DatabaseStorage();
