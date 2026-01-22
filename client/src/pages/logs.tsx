import { Sidebar } from "@/components/layout/Sidebar";
import { useLogs } from "@/hooks/use-logs";
import { Card, CardContent } from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";
import { Activity } from "lucide-react";

export default function LogsPage() {
  const { data: logs } = useLogs();

  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Activity Logs</h1>
          <p className="text-muted-foreground">Audit trail of system actions</p>
        </div>

        <Card className="max-w-3xl">
          <CardContent className="p-0">
            {logs?.map((log, i) => (
              <div key={log.id} className={`p-4 flex gap-4 items-start ${i !== logs.length - 1 ? 'border-b border-border' : ''} hover:bg-muted/30 transition-colors`}>
                <div className="mt-1 bg-gray-100 p-2 rounded-full">
                  <Activity className="w-4 h-4 text-gray-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{log.message}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(log.timestamp || new Date()), { addSuffix: true })}
                  </p>
                </div>
              </div>
            ))}
            {logs?.length === 0 && (
              <div className="p-8 text-center text-muted-foreground">No activity recorded yet.</div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
