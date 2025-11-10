import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MilestoneMediaItem } from "@/hooks/use-milestone-media";
import { useRef, useState } from "react";
import {
  Calendar,
  Camera,
  Image as ImageIcon,
  Loader2,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Circle,
} from "lucide-react";

type MilestoneStatus = "completed" | "late" | "at-risk" | "upcoming";

export interface StakeholderMilestone {
  id: string;
  title: string;
  description?: string;
  plannedDate: string;
  actualDate?: string;
  status: MilestoneStatus;
  impactSummary?: string;
  media: MilestoneMediaItem[];
  progressPercent?: number;
}

interface StakeholderMilestoneTimelineProps {
  milestones: StakeholderMilestone[];
  mode: "pm" | "stakeholder";
  onUploadPhoto?: (milestoneId: string, file: File) => Promise<void>;
  onRemovePhoto?: (milestoneId: string, mediaId: string) => void;
}

const STATUS_META: Record<MilestoneStatus, { label: string; color: string; icon: JSX.Element }> = {
  completed: {
    label: "Completed",
    color: "bg-green-50 text-green-700 border-green-200",
    icon: <CheckCircle2 className="h-4 w-4 text-green-600" />,
  },
  late: {
    label: "Completed Late",
    color: "bg-orange-50 text-orange-700 border-orange-200",
    icon: <AlertTriangle className="h-4 w-4 text-orange-600" />,
  },
  "at-risk": {
    label: "At Risk",
    color: "bg-red-50 text-red-700 border-red-200",
    icon: <AlertTriangle className="h-4 w-4 text-red-600" />,
  },
  upcoming: {
    label: "Upcoming",
    color: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <Circle className="h-4 w-4 text-blue-500" />,
  },
};

const formatDate = (isoDate: string) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "TBD";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export function StakeholderMilestoneTimeline({
  milestones,
  mode,
  onUploadPhoto,
  onRemovePhoto,
}: StakeholderMilestoneTimelineProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeMilestone, setActiveMilestone] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleSelectFile = (milestoneId: string) => {
    setActiveMilestone(milestoneId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || !activeMilestone || !onUploadPhoto) {
      return;
    }
    const [file] = Array.from(event.target.files);
    if (!file) return;
    try {
      setIsUploading(true);
      await onUploadPhoto(activeMilestone, file);
    } finally {
      setIsUploading(false);
      setActiveMilestone(null);
      event.target.value = "";
    }
  };

  return (
    <Card className="overflow-hidden border shadow-sm">
      <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Camera className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Milestone Timeline</CardTitle>
        </div>
        <div className="text-sm text-muted-foreground">
          Stakeholder-friendly timeline with visual proof of progress
        </div>
      </CardHeader>
      <CardContent className="relative">
        {/* timeline line */}
        <div className="absolute left-6 top-6 bottom-6 w-px bg-border" aria-hidden />
        <div className="space-y-8">
          {milestones.map((milestone) => {
            const statusMeta = STATUS_META[milestone.status];
            const hasMedia = milestone.media.length > 0;

            return (
              <div key={milestone.id} className="relative pl-14">
                <div className="absolute left-4 top-1 flex h-4 w-4 items-center justify-center rounded-full border border-border bg-background">
                  <div
                    className={`h-2.5 w-2.5 rounded-full ${
                      milestone.status === "completed"
                        ? "bg-green-500"
                        : milestone.status === "late"
                        ? "bg-orange-500"
                        : milestone.status === "at-risk"
                        ? "bg-red-500"
                        : "bg-blue-500"
                    }`}
                  />
                </div>
                <div className="rounded-xl border border-border bg-card shadow-sm">
                  <div className="border-b border-border/60 bg-muted/40 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">{milestone.title}</h3>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Planned {formatDate(milestone.plannedDate)}
                        {milestone.actualDate && (
                          <>
                            <span className="text-muted-foreground/60">•</span>
                            <span>Actual {formatDate(milestone.actualDate)}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <Badge className={`${statusMeta.color} flex items-center gap-1`}>
                      {statusMeta.icon}
                      {statusMeta.label}
                    </Badge>
                  </div>
                  <div className="px-5 py-4 space-y-4">
                    {milestone.description && (
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {milestone.description}
                      </p>
                    )}
                    {milestone.impactSummary && (
                      <div className="rounded-lg bg-primary/5 px-4 py-3 text-sm text-primary">
                        {milestone.impactSummary}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-foreground">Progress evidence</p>
                        {mode === "pm" && onUploadPhoto && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 rounded-full px-3 gap-2"
                            onClick={() => handleSelectFile(milestone.id)}
                            disabled={isUploading}
                          >
                            {isUploading && activeMilestone === milestone.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Camera className="h-3.5 w-3.5" />
                            )}
                            {isUploading && activeMilestone === milestone.id ? "Uploading..." : "Add photo"}
                          </Button>
                        )}
                      </div>
                      {hasMedia ? (
                        <div className="grid gap-3 sm:grid-cols-3">
                          {milestone.media.map((mediaItem) => (
                            <figure
                              key={mediaItem.id}
                              className="relative overflow-hidden rounded-lg border bg-muted/40"
                            >
                              <img
                                src={mediaItem.dataUrl}
                                alt={`${milestone.title} evidence`}
                                className="h-36 w-full object-cover"
                              />
                              <figcaption className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground bg-background/90">
                                <span className="truncate">{mediaItem.fileName}</span>
                                {mode === "pm" && onRemovePhoto && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => onRemovePhoto(milestone.id, mediaItem.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </figcaption>
                            </figure>
                          ))}
                        </div>
                      ) : (
                        <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 text-center text-sm text-muted-foreground">
                          <ImageIcon className="mb-2 h-6 w-6 opacity-60" />
                          {mode === "pm"
                            ? "Upload site photos to give stakeholders visual proof."
                            : "Photos pending – your project manager is curating updates."}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <Input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </CardContent>
    </Card>
  );
}

