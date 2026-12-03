import { useState } from 'react';
import { GitCompare } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { Card, CardHeader } from '../components/ui/Card';
import { SourceBadge } from '../components/ui/Badge';
import { FoodSearchPanel } from '../components/FoodSearchPanel';
import { NUTRIENT_META } from '../utils/nutritionCalculator';

export function FoodComparisonPage() {
  const [foodA, setFoodA] = useState(null);
  const [foodB, setFoodB] = useState(null);
  const [pickingSlot, setPickingSlot] = useState('A');

  const handleSelect = (food) => {
    if (pickingSlot === 'A') {
      setFoodA(food);
      if (!foodB) setPickingSlot('B');
    } else {
      setFoodB(food);
    }
  };

  const chartData =
    foodA && foodB
      ? [
          { name: 'Protein (g)', A: foodA.nutritionPerBase?.protein || 0, B: foodB.nutritionPerBase?.protein || 0 },
          { name: 'Carbs (g)', A: foodA.nutritionPerBase?.carbs || 0, B: foodB.nutritionPerBase?.carbs || 0 },
          { name: 'Fat (g)', A: foodA.nutritionPerBase?.fat || 0, B: foodB.nutritionPerBase?.fat || 0 },
          { name: 'Fibre (g)', A: foodA.nutritionPerBase?.fibre || 0, B: foodB.nutritionPerBase?.fibre || 0 },
          { name: 'Total Sugar (g)', A: foodA.nutritionPerBase?.totalSugar ?? foodA.nutritionPerBase?.sugar ?? 0, B: foodB.nutritionPerBase?.totalSugar ?? foodB.nutritionPerBase?.sugar ?? 0 },
          { name: 'Added Sugar (g)', A: foodA.nutritionPerBase?.addedSugar ?? 0, B: foodB.nutritionPerBase?.addedSugar ?? 0 },
        ]
      : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Food Comparison</h1>
        <p className="text-sm text-[var(--nt-muted)]">
          Compare two foods side by side across calories, macros, fibre, sugar, and sodium.
        </p>
      </div>

      <Card>
        <CardHeader
          title={`Select Food ${pickingSlot}`}
          subtitle="Click Food A or Food B below to choose which slot you are filling"
          action={
            <div className="flex gap-2">
              <button
                onClick={() => setPickingSlot('A')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                  pickingSlot === 'A'
                    ? 'border-nt-accent bg-nt-accent/15 text-nt-mint'
                    : 'border-[var(--nt-border)] text-[var(--nt-muted)]'
                }`}
              >
                Selecting: Food A
              </button>
              <button
                onClick={() => setPickingSlot('B')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                  pickingSlot === 'B'
                    ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                    : 'border-[var(--nt-border)] text-[var(--nt-muted)]'
                }`}
              >
                Selecting: Food B
              </button>
            </div>
          }
        />
        <FoodSearchPanel compact actionLabel={`Set as ${pickingSlot}`} onSelectFood={handleSelect} />
      </Card>

      {foodA && foodB ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader title="Side-by-Side Nutrient Comparison" subtitle="Values shown per food's base quantity" />
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[var(--nt-border)] text-xs text-[var(--nt-muted)]">
                    <th className="pb-3 font-medium">Nutrient</th>
                    <th className="pb-3 font-medium text-nt-mint">
                      {foodA.name} ({foodA.baseQuantity}
                      {foodA.baseUnit})
                    </th>
                    <th className="pb-3 font-medium text-sky-300">
                      {foodB.name} ({foodB.baseQuantity}
                      {foodB.baseUnit})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nt-border)] font-mono tabular-nums">
                  {NUTRIENT_META.map((n) => {
                    const valA = n.key === 'totalSugar' ? foodA.nutritionPerBase?.totalSugar ?? foodA.nutritionPerBase?.sugar : foodA.nutritionPerBase?.[n.key];
                    const valB = n.key === 'totalSugar' ? foodB.nutritionPerBase?.totalSugar ?? foodB.nutritionPerBase?.sugar : foodB.nutritionPerBase?.[n.key];
                    return (
                      <tr key={n.key}>
                        <td className="py-2.5 font-sans text-[var(--nt-muted)]">{n.label}</td>
                        <td className="py-2.5 font-semibold">
                          {n.key === 'addedSugar' && (valA === null || valA === undefined) ? 'Unknown' : `${valA ?? 0} ${n.unit}`}
                        </td>
                        <td className="py-2.5 font-semibold">
                          {n.key === 'addedSugar' && (valB === null || valB === undefined) ? 'Unknown' : `${valB ?? 0} ${n.unit}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader title="Visual Macro Comparison" />
            <div className="flex flex-wrap gap-2 mb-4">
              <SourceBadge source={foodA.source} isDemoData={foodA.isDemoData} />
              <span className="text-xs text-[var(--nt-muted)]">vs</span>
              <SourceBadge source={foodB.source} isDemoData={foodB.isDemoData} />
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(154,168,163,0.12)" />
                  <XAxis dataKey="name" tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9AA8A3', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#121819',
                      border: '1px solid rgba(145,229,186,0.2)',
                      borderRadius: '12px',
                      color: '#F5F7F6',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="A" name={foodA.name} fill="#37C989" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="B" name={foodB.name} fill="#38BDF8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      ) : (
        <Card className="py-12 text-center text-sm text-[var(--nt-muted)] flex flex-col items-center gap-2">
          <GitCompare className="h-8 w-8 text-nt-accent" />
          <p>Select both Food A and Food B above to view their side-by-side comparison.</p>
        </Card>
      )}
    </div>
  );
}
