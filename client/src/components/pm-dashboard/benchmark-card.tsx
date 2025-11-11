import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

const MOCK_PEER_SPI: number[] = [
  0.74, 0.78, 0.81, 0.84, 0.86, 0.88, 0.9, 0.92, 0.95, 0.97,
  0.99, 1.02, 1.04, 1.06, 1.08, 1.1, 1.12, 1.15, 1.18, 1.22,
];

interface BenchmarkCardProps {
  spi: number;
}

const toOrdinal = (value: number) => {
  const remainder = value % 100;
  if (remainder >= 11 && remainder <= 13) {
    return `${value}th`;
  }
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
};

export function BenchmarkCard({ spi }: BenchmarkCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const percentile = useMemo(() => {
    if (!Number.isFinite(spi) || spi <= 0) return 0;
    const peers = [...MOCK_PEER_SPI];
    if (!peers.includes(spi)) {
      peers.push(spi);
    }
    peers.sort((a, b) => a - b);
    const rank = peers.filter((value) => value <= spi).length;
    return Math.round((rank / peers.length) * 100);
  }, [spi]);

  const percentileLabel =
    percentile <= 0
      ? "Insufficient peer data"
      : `${toOrdinal(Math.max(1, Math.min(100, percentile)))} percentile vs peers`;

  const normalizedSPI = Number.isFinite(spi) ? spi : 1;

  return (
    <Card className="h-full">
      <CardHeader className="gap-3">
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">
            Peer Performance Insight
          </div>
          <CardTitle className="text-lg font-semibold text-foreground">Benchmarks (Beta)</CardTitle>
        </div>
        <CardDescription>
          Peers are anonymized projects in similar scope.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <div className="text-xl font-semibold text-foreground">{normalizedSPI.toFixed(2)}</div>
          <div className="text-[11px] text-muted-foreground uppercase tracking-[0.04em]">{percentileLabel}</div>
        </div>
        <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
          <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary/80">
            <ChevronDown className={`h-4 w-4 transition-transform ${detailsOpen ? "rotate-180" : ""}`} />
            How this is computed
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Percentile is calculated using peer Schedule Performance Index (SPI) values captured from comparable
              projects. Formula:&nbsp;
              <code className="rounded bg-neutral-subtle px-1 py-0.5 text-xs text-foreground">
                (peers ≤ SPI ÷ total peers) × 100
              </code>
              .
            </p>
            <p>
              Peer data is anonymized and refreshed quarterly. Replace these mock values with portfolio SPI metrics when
              connected to production data.
            </p>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

