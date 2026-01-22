import { z } from "zod";
import { insertUserSchema, insertStaffSchema, insertServiceSchema, insertAppointmentSchema, users, staff, services, appointments, logs } from "./schema";

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  conflict: z.object({ message: z.string() }),
};

export const api = {
  auth: {
    login: {
      method: "POST" as const,
      path: "/api/login",
      input: z.object({ username: z.string(), password: z.string() }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: z.object({ message: z.string() }),
      },
    },
    logout: {
      method: "POST" as const,
      path: "/api/logout",
      responses: { 200: z.void() },
    },
    register: {
      method: "POST" as const,
      path: "/api/register",
      input: insertUserSchema,
      responses: { 201: z.custom<typeof users.$inferSelect>() },
    },
    me: {
      method: "GET" as const,
      path: "/api/user",
      responses: { 200: z.custom<typeof users.$inferSelect>().nullable() },
    },
  },
  staff: {
    list: {
      method: "GET" as const,
      path: "/api/staff",
      responses: { 200: z.array(z.custom<typeof staff.$inferSelect & { appointmentCount?: number }>()) },
    },
    create: {
      method: "POST" as const,
      path: "/api/staff",
      input: insertStaffSchema,
      responses: { 201: z.custom<typeof staff.$inferSelect>() },
    },
    update: {
      method: "PATCH" as const,
      path: "/api/staff/:id",
      input: insertStaffSchema.partial(),
      responses: { 200: z.custom<typeof staff.$inferSelect>() },
    },
  },
  services: {
    list: {
      method: "GET" as const,
      path: "/api/services",
      responses: { 200: z.array(z.custom<typeof services.$inferSelect>()) },
    },
    create: {
      method: "POST" as const,
      path: "/api/services",
      input: insertServiceSchema,
      responses: { 201: z.custom<typeof services.$inferSelect>() },
    },
  },
  appointments: {
    list: {
      method: "GET" as const,
      path: "/api/appointments",
      responses: { 
        200: z.array(z.custom<typeof appointments.$inferSelect & { 
          staff: typeof staff.$inferSelect | null, 
          service: typeof services.$inferSelect 
        }>()) 
      },
    },
    create: {
      method: "POST" as const,
      path: "/api/appointments",
      input: insertAppointmentSchema,
      responses: {
        201: z.custom<typeof appointments.$inferSelect>(),
        409: errorSchemas.conflict,
      },
    },
    update: {
      method: "PATCH" as const,
      path: "/api/appointments/:id",
      input: insertAppointmentSchema.partial(),
      responses: { 200: z.custom<typeof appointments.$inferSelect>() },
    },
  },
  logs: {
    list: {
      method: "GET" as const,
      path: "/api/logs",
      responses: { 200: z.array(z.custom<typeof logs.$inferSelect>()) },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
