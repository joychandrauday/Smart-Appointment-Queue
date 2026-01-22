import { useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { useAppointments, useUpdateAppointment } from "@/hooks/use-appointments";
import { useStaff } from "@/hooks/use-staff";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDistanceToNow } from "date-fns";
import { User, Clock, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Queue() {
  const { data: appointments } = useAppointments();
  const { data: staffList } = useStaff();
  const updateMutation = useUpdateAppointment();
  const { toast } = useToast();
  const [selectedStaff, setSelectedStaff] = useState<string | undefined>();

  // Filter only unassigned appointments
  const queue = appointments?.filter(app => !app.staffId && app.status !== "cancelled").sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const handleAssign = (appointmentId: number) => {
    if (!selectedStaff) return;
    
    updateMutation.mutate({ 
      id: appointmentId, 
      staffId: parseInt(selectedStaff),
      status: "scheduled"
    }, {
      onSuccess: () => {
        toast({ title: "Assigned", description: "Patient assigned to staff member successfully." });
        setSelectedStaff(undefined);
      },
      onError: (err) => {
        toast({ title: "Failed", description: err.message, variant: "destructive" });
      }
    });
  };

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Waiting Queue</h1>
          <p className="text-muted-foreground">Manage unassigned patients waiting for service</p>
        </div>

        <div className="space-y-4">
          {queue?.map((item, index) => (
            <Card key={item.id} className="p-6 flex items-center justify-between border-l-8 border-l-orange-400 animate-in fade-in slide-in-from-bottom-2 duration-500" style={{ animationDelay: `${index * 100}ms` }}>
              <div className="flex items-center gap-6">
                <div className="text-4xl font-black text-gray-200">
                  #{index + 1}
                </div>
                <div>
                  <h3 className="font-bold text-xl">{item.customerName}</h3>
                  <div className="flex gap-4 text-sm text-muted-foreground mt-2">
                    <span className="flex items-center gap-1 bg-gray-100 px-2 py-1 rounded">
                      <Clock className="w-3 h-3" /> 
                      Waited {formatDistanceToNow(new Date(item.date))}
                    </span>
                    <span className="flex items-center gap-1 bg-blue-50 text-blue-700 px-2 py-1 rounded">
                      Service: {item.service.name}
                    </span>
                  </div>
                </div>
              </div>

              <Dialog>
                <DialogTrigger asChild>
                  <Button className="gap-2">
                    Assign Staff <ArrowRight className="w-4 h-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Assign {item.customerName} to...</DialogTitle>
                  </DialogHeader>
                  <div className="py-4 space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Select Available Staff</label>
                      <Select onValueChange={setSelectedStaff}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a staff member" />
                        </SelectTrigger>
                        <SelectContent>
                          {staffList?.filter(s => s.role === item.service.requiredRole).map(s => (
                            <SelectItem key={s.id} value={String(s.id)} disabled={!s.isAvailable}>
                              {s.name} ({s.appointmentCount}/{s.capacity} load)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button className="w-full" onClick={() => handleAssign(item.id)} disabled={!selectedStaff || updateMutation.isPending}>
                      Confirm Assignment
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </Card>
          ))}

          {queue?.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground bg-white rounded-xl border border-dashed border-gray-200">
              <div className="bg-gray-50 p-4 rounded-full mb-4">
                <User className="w-8 h-8 text-gray-400" />
              </div>
              <p className="text-lg font-medium">Queue is empty</p>
              <p className="text-sm">All patients have been assigned.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
