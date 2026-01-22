import { useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { useAppointments, useCreateAppointment, useUpdateAppointment } from "@/hooks/use-appointments";
import { useStaff } from "@/hooks/use-staff";
import { useServices } from "@/hooks/use-services";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { Plus, Search, Calendar as CalendarIcon, Clock, User, CheckCircle2, XCircle } from "lucide-react";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { insertAppointmentSchema } from "@shared/schema";

const createFormSchema = insertAppointmentSchema.pick({
  customerName: true,
  serviceId: true,
  staffId: true,
  date: true,
});

export default function Appointments() {
  const { data: appointments, isLoading } = useAppointments();
  const { data: staffList } = useStaff();
  const { data: services } = useServices();
  const [search, setSearch] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();

  const createMutation = useCreateAppointment();
  const updateMutation = useUpdateAppointment();

  const form = useForm({
    resolver: zodResolver(createFormSchema),
    defaultValues: {
      customerName: "",
      serviceId: undefined,
      staffId: null, // Can be null (Queue)
      date: new Date(),
    },
  });

  const filteredAppointments = appointments?.filter(app => 
    app.customerName.toLowerCase().includes(search.toLowerCase()) ||
    app.service?.name.toLowerCase().includes(search.toLowerCase())
  );

  const onSubmit = (data: any) => {
    // Coerce types because Select returns strings
    const payload = {
      ...data,
      serviceId: Number(data.serviceId),
      staffId: data.staffId ? Number(data.staffId) : null,
      date: new Date(data.date), // Ensure date object
    };

    createMutation.mutate(payload, {
      onSuccess: () => {
        toast({ title: "Success", description: "Appointment created successfully" });
        setIsDialogOpen(false);
        form.reset();
      },
      onError: (err) => {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      },
    });
  };

  const handleStatusChange = (id: number, status: string) => {
    updateMutation.mutate({ id, status });
  };

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Appointments</h1>
            <p className="text-muted-foreground">Manage schedules and bookings</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all">
                <Plus className="w-5 h-5" /> New Appointment
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Book Appointment</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
                  <FormField
                    control={form.control}
                    name="customerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Patient Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="serviceId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Service</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={String(field.value)}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select Service" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {services?.map(s => (
                                <SelectItem key={s.id} value={String(s.id)}>
                                  {s.name} ({s.duration}m)
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Date & Time</FormLabel>
                          <FormControl>
                            <Input 
                              type="datetime-local" 
                              {...field} 
                              value={field.value ? format(field.value, "yyyy-MM-dd'T'HH:mm") : ""}
                              onChange={(e) => field.onChange(new Date(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="staffId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assign Staff (Optional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value ? String(field.value) : undefined}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Auto-Queue (No Preference)" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                             <SelectItem value="">Auto-Queue (No Preference)</SelectItem>
                            {staffList?.map(s => (
                              <SelectItem key={s.id} value={String(s.id)} disabled={!s.isAvailable}>
                                {s.name} — {s.role} ({s.appointmentCount || 0}/{s.capacity})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">If left blank, appointment goes to Waiting Queue.</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full mt-2" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Booking..." : "Confirm Booking"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input 
            placeholder="Search by patient name or service..." 
            className="pl-10 bg-white border-none shadow-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="grid gap-4">
          {filteredAppointments?.map((app) => (
            <Card key={app.id} className="p-4 flex items-center justify-between hover:shadow-md transition-shadow border-l-4 border-l-primary/50">
              <div className="flex gap-4 items-center">
                <div className="bg-primary/10 p-3 rounded-full text-primary">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">{app.customerName}</h3>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" /> 
                      {format(new Date(app.date), "MMM d, h:mm a")}
                    </span>
                    <span className="flex items-center gap-1">
                      <StethoscopeIcon className="w-4 h-4" /> 
                      {app.service.name}
                    </span>
                    {app.staff ? (
                      <span className="flex items-center gap-1 text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full text-xs font-medium">
                        Dr. {app.staff.name}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full text-xs font-medium">
                        In Queue
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {app.status === 'scheduled' && (
                  <>
                    <Button size="sm" variant="ghost" className="text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => handleStatusChange(app.id, "completed")}>
                      <CheckCircle2 className="w-4 h-4 mr-1" /> Complete
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleStatusChange(app.id, "cancelled")}>
                      <XCircle className="w-4 h-4 mr-1" /> Cancel
                    </Button>
                  </>
                )}
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  app.status === 'completed' ? 'bg-green-100 text-green-700' :
                  app.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                  'bg-blue-100 text-blue-700'
                }`}>
                  {app.status}
                </div>
              </div>
            </Card>
          ))}
          {filteredAppointments?.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              No appointments found matching your search.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function StethoscopeIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.8 2.3A.3.3 0 0 0 5 2h14a.3.3 0 0 0 .2.3h0a2 2 0 0 0 2 2v0a2 2 0 0 0 2 2h0a.3.3 0 0 0 .3-.3V2" />
      <path d="M18 2a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2" />
      <path d="M6 2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2" />
      <path d="M12 10v4" />
      <path d="M12 18a4 4 0 1 0 0-8" />
    </svg>
  );
}
