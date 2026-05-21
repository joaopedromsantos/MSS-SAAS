"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardMetrics, ClientBagCount } from "@/actions/metrics";

const PIE_COLORS = [
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#a855f7",
  "#14b8a6",
  "#f97316",
];

interface Props {
  data: DashboardMetrics;
}

function makeClientTick(sacarias_por_cliente: ClientBagCount[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function ClientBarTick(props: any) {
    const { x = 0, y = 0, payload } = props;
    if (!payload?.value) return null;
    const client = sacarias_por_cliente.find((c) => c.name === payload.value);
    const initials = (payload.value as string).slice(0, 2).toUpperCase();

    return (
      <g transform={`translate(${x},${y})`}>
        <foreignObject x={-18} y={4} width={36} height={36}>
          {client?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={client.logo_url}
              alt={payload.value}
              style={{ width: 32, height: 32, borderRadius: "50%", objectFit: "cover", border: "1px solid #e5e7eb" }}
            />
          ) : (
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "#6366f1",
                color: "#fff",
                fontSize: 12,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {initials}
            </div>
          )}
        </foreignObject>
      </g>
    );
  };
}

export function MetricsDashboard({ data }: Props) {
  const {
    sacarias_no_mes,
    entregas_hoje,
    top_cliente,
    media_diaria_semana,
    tipos,
    pesos,
    sacarias_por_cliente,
  } = data;

  const mesAtual = new Date().toLocaleString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground capitalize">{mesAtual}</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Sacarias no mês
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{sacarias_no_mes.toLocaleString("pt-BR")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Entregas hoje
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{entregas_hoje}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Top cliente do mês
            </CardTitle>
          </CardHeader>
          <CardContent>
            {top_cliente ? (
              <div className="flex items-center gap-2">
                {top_cliente.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={top_cliente.logo_url}
                    alt={top_cliente.name}
                    className="h-8 w-8 rounded-full object-cover border flex-shrink-0"
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-xs font-bold text-primary">
                    {top_cliente.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm font-bold leading-tight truncate max-w-[120px]">
                    {top_cliente.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {top_cliente.total_bags.toLocaleString("pt-BR")} sacas
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Nenhum pedido</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Média diária (semana)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{media_diaria_semana.toLocaleString("pt-BR")}</p>
            <p className="text-xs text-muted-foreground">sacarias / dia útil</p>
          </CardContent>
        </Card>
      </div>

      {/* Bar chart: sacarias por cliente */}
      {sacarias_por_cliente.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sacarias por cliente (mês)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={sacarias_por_cliente.map((c) => ({ name: c.name, Sacarias: c.total_bags }))}
                margin={{ top: 10, right: 20, left: 0, bottom: 50 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={makeClientTick(sacarias_por_cliente)}
                  height={50}
                />
                <YAxis />
                <Tooltip formatter={(value) => [`${value} sacarias`, "Sacarias"]} />
                <Bar dataKey="Sacarias" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Pie charts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tipos de sacaria (mês)</CardTitle>
          </CardHeader>
          <CardContent>
            {tipos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={tipos}
                    dataKey="quantity"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, percent }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                    labelLine={false}
                  >
                    {tipos.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value ?? 0} sacarias`, "Quantidade"]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pesos de sacaria (mês)</CardTitle>
          </CardHeader>
          <CardContent>
            {pesos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Sem dados</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={pesos}
                    dataKey="quantity"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, percent }) =>
                      `${name} kg ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                    labelLine={false}
                  >
                    {pesos.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value ?? 0} sacarias`, "Quantidade"]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
