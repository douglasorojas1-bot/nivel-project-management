import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ScorecardRow {
  trade: string;
  subcontractor: string;
  spi: number;
  cpi: number;
}

const MOCK_SUBCONTRACTORS: ScorecardRow[] = [
  { trade: "Demo", subcontractor: "Metro Demo Inc", spi: 0.92, cpi: 0.95 },
  { trade: "Structural", subcontractor: "Gotham Steel LLC", spi: 0.86, cpi: 0.89 },
  { trade: "MEP", subcontractor: "Brooklyn MEP Co", spi: 0.97, cpi: 1.03 },
  { trade: "Finishes", subcontractor: "Hudson Interiors", spi: 0.88, cpi: 0.91 },
];

const getPerformanceClass = (value: number) => (value < 0.9 ? "text-rose-600 font-semibold" : "text-foreground");

export function SubcontractorScorecard() {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Subcontractor Scorecard</CardTitle>
        <CardDescription>SPI and CPI trending by trade for accountability.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Trade</TableHead>
              <TableHead>Subcontractor</TableHead>
              <TableHead className="w-[80px]">SPI</TableHead>
              <TableHead className="w-[80px]">CPI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {MOCK_SUBCONTRACTORS.map((row) => (
              <TableRow key={row.trade}>
                <TableCell className="font-medium">{row.trade}</TableCell>
                <TableCell>{row.subcontractor}</TableCell>
                <TableCell className={getPerformanceClass(row.spi)}>{row.spi.toFixed(2)}</TableCell>
                <TableCell className={getPerformanceClass(row.cpi)}>{row.cpi.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

