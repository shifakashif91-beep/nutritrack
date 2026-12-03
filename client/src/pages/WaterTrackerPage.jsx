import { useState, useEffect, useCallback } from 'react';
import { Droplets, Plus, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { getTodayISO, formatReadableDate } from '../utils/dateUtils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { ProgressBar } from '../components/ui/ProgressBar';

export function WaterTrackerPage() {
  const { addToast } = useToast();
  const [date, setDate] = useState(getTodayISO());
  const [currentLog, setCurrentLog] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [customMl, setCustomMl] = useState(300);
  const [targetInput, setTargetInput] = useState(2500);
  const [loading, setLoading] = useState(true);

  const loadWater = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/water', { params: { date } });
      setCurrentLog(data.currentLog);
      setTargetInput(data.currentLog?.targetMl || 2500);
      setRecentLogs(data.recentLogs || []);
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [date, addToast]);

  useEffect(() => {
    loadWater();
  }, [loadWater]);

  const handleAdd = async (amountMl) => {
    try {
      await api.post('/water', { date, amountMl: Number(amountMl) });
      addToast(`Added ${amountMl} ml water!`);
      loadWater();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleUpdateTarget = async () => {
    if (!currentLog?._id) {
      try {
        await api.put('/users/goals', { waterMl: Number(targetInput) });
        addToast('Default daily water target updated!');
        loadWater();
      } catch (err) {
        addToast(getApiErrorMessage(err), 'error');
      }
      return;
    }
    try {
      await api.put(`/water/${currentLog._id}`, { targetMl: Number(targetInput) });
      await api.put('/users/goals', { waterMl: Number(targetInput) });
      addToast('Water target updated!');
      loadWater();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  const handleRemoveEntry = async (entryId) => {
    if (!currentLog?._id) return;
    try {
      await api.put(`/water/${currentLog._id}`, { removeEntryId: entryId });
      addToast('Water entry removed.');
      loadWater();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Water Tracker</h1>
          <p className="text-sm text-[var(--nt-muted)]">
            Track daily hydration independently from your meal nutrition.
          </p>
        </div>
        <div className="w-48">
          <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-5">
          <CardHeader
            title={`Hydration for ${formatReadableDate(date)}`}
            subtitle="Quick-add a glass, bottle, or custom amount"
          />

          <ProgressBar
            label="Daily Water Intake"
            value={currentLog?.totalAmountMl || 0}
            target={currentLog?.targetMl || 2500}
            unit="ml"
            color="#38BDF8"
          />

          <div className="flex flex-wrap gap-2.5 pt-2">
            {[200, 250, 500, 750, 1000].map((amt) => (
              <Button key={amt} variant="secondary" size="sm" onClick={() => handleAdd(amt)}>
                <Droplets className="h-3.5 w-3.5 text-sky-400" />
                +{amt} ml
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-[var(--nt-border)]">
            <div className="w-36">
              <Input
                label="Custom Amount (ml)"
                type="number"
                min="1"
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
              />
            </div>
            <Button onClick={() => handleAdd(customMl)}>
              <Plus className="h-4 w-4" />
              Add Custom
            </Button>

            <div className="w-36 sm:ml-auto">
              <Input
                label="Daily Target (ml)"
                type="number"
                min="100"
                step="100"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
              />
            </div>
            <Button variant="secondary" onClick={handleUpdateTarget}>
              Save Target
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Today's Entries" subtitle={`${currentLog?.entries?.length || 0} logged drinks`} />
          {loading ? (
            <p className="text-sm text-[var(--nt-muted)]">Loading...</p>
          ) : (currentLog?.entries || []).length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--nt-muted)]">No water entries logged for {date} yet.</p>
          ) : (
            <div className="divide-y divide-[var(--nt-border)] max-h-64 overflow-y-auto">
              {currentLog.entries.map((entry) => (
                <div key={entry._id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-sky-400" />
                    <span className="font-mono font-semibold">{entry.amountMl} ml</span>
                  </div>
                  <button
                    onClick={() => handleRemoveEntry(entry._id)}
                    className="text-[var(--nt-muted)] hover:text-rose-400 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent Hydration History" subtitle="Your last 14 logged days" />
        {recentLogs.length === 0 ? (
          <p className="text-sm text-[var(--nt-muted)]">No previous water records yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentLogs.map((log) => (
              <div
                key={log._id}
                className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-secondary)] p-3 flex items-center justify-between"
              >
                <span className="text-xs text-[var(--nt-muted)]">{formatReadableDate(log.date)}</span>
                <span className="font-mono text-sm font-bold text-sky-300">{log.totalAmountMl} ml</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
