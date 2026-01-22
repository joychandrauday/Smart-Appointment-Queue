import { Sidebar } from "@/components/layout/Sidebar";
import { useAppointments } from "@/hooks/use-appointments";
import { useStaff } from "@/hooks/use-staff";
import { StatCard } from "@/components/ui/stat-card";
import { Users, Clock, CalendarCheck, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function Dashboard() {
  const { data: appointments } = useAppointments();
  const { data: staffList } = useStaff();

  // Calculations
  const today = new Date().toDateString();
  const todaysAppointments = appointments?.filter(
    (app) => new Date(app.date).toDateString() === today
  );

  const totalToday = todaysAppointments?.length || 0;
  const completedToday = todaysAppointments?.filter((app) => app.status === "completed").length || 0;
  const pendingToday = todaysAppointments?.filter((app) => app.status === "scheduled").length || 0;
  const waitingQueue = appointments?.filter((app) => !app.staffId && app.status !== "cancelled").length || 0;

  // Chart Data: Appointments by Status
  const chartData = [
    { name: "Scheduled", count: pendingToday },
    { name: "Completed", count: completedToday },
    { name: "In Queue", count: waitingQueue },
    { name: "Cancelled", count: todaysAppointments?.filter(a => a.status === "cancelled").length || 0 },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">Overview of today's clinic activity</p>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <StatCard
            title="Total Appointments"
            value={totalToday}
            icon={CalendarCheck}
            description="Scheduled for today"
            color="primary"
          />
          <StatCard
            title="Waiting Queue"
            value={waitingQueue}
            icon={Clock}
            description="Patients waiting for assignment"
            color="orange"
          />
          <StatCard
            title="Completed"
            value={completedToday}
            icon={Activity}
            description="Successful consultations"
            color="accent"
          />
          <StatCard
            title="Staff Active"
            value={staffList?.filter(s => s.isAvailable).length || 0}
            icon={Users}
            description={`Total staff: ${staffList?.length || 0}`}
            color="purple"
          />
        </div>

        <div className="grid gap-6 md:grid-cols-7">
          {/* Staff Load Summary */}
          <Card className="col-span-4 shadow-sm border-none">
            <CardHeader>
              <CardTitle>Staff Load Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {staffList?.map((staff) => {
                const load = staff.appointmentCount || 0;
                const capacity = staff.capacity;
                const percentage = Math.min((load / capacity) * 100, 100);
                const isOverloaded = load >= capacity;

                return (
                  <div key={staff.id} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <div className="font-medium flex items-center gap-2">
                        {staff.name}
                        <span className="text-muted-foreground text-xs font-normal">({staff.role})</span>
                      </div>
                      <span className={isOverloaded ? "text-red-500 font-bold" : "text-muted-foreground"}>
                        {load} / {capacity}
                      </span>
                    </div>
                    <Progress value={percentage} className={isOverloaded ? "bg-red-100 [&>div]:bg-red-500" : ""} />
                  </div>
                );
              })}
              {staffList?.length === 0 && <p className="text-muted-foreground text-sm">No staff configured.</p>}
            </CardContent>
          </Card>

          {/* Chart */}
          <Card className="col-span-3 shadow-sm border-none">
            <CardHeader>
              <CardTitle>Appointment Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={12} tickMargin={10} />
                    <YAxis axisLine={false} tickLine={false} fontSize={12} />
                    <Tooltip 
                      cursor={{ fill: '#f3f4f6' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
