import { useState } from "react";
import { CheckCheck, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fixTimelineIssue, validateTimeline } from "@/lib/timeline";
import type { Recap } from "@/lib/types";

export function TimelineValidation({ recap, onChange }: { recap: Recap; onChange: (recap: Recap) => void }) {
  const [checked, setChecked] = useState(false);
  const issues = validateTimeline(recap);
  const errors = issues.filter((issue) => issue.severity === "error").length;
  return <div className="space-y-4">
    <Button onClick={() => setChecked(true)}><CheckCheck className="h-4 w-4" />Validate timeline contract</Button>
    {checked && <>
      <div className="flex flex-wrap gap-2" role="status">
        <Badge variant={errors ? "destructive" : "secondary"}>{errors} errors</Badge>
        <Badge variant={issues.length > errors ? "default" : "secondary"}>{issues.length - errors} warnings</Badge>
        <Badge variant="outline">{recap.scenes.filter((_, index) => !issues.some((issue) => issue.index === index)).length} scenes passed</Badge>
      </div>
      {recap.scenes.map((scene, index) => {
        const sceneIssues = issues.filter((issue) => issue.index === index);
        return <div key={index} className="border-b border-border pb-3">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium">
            <span>Scene {index + 1} · {scene.chapter}</span>
            <Badge variant={sceneIssues.some((issue) => issue.severity === "error") ? "destructive" : sceneIssues.length ? "default" : "secondary"}>{sceneIssues.some((issue) => issue.severity === "error") ? "Error" : sceneIssues.length ? "Warning" : "Pass"}</Badge>
          </div>
          {sceneIssues.map((issue) => <div key={issue.code} className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="flex-1 text-xs text-muted-foreground">{issue.message}</p>
            <Button size="sm" variant="outline" onClick={() => onChange(fixTimelineIssue(recap, issue))}><Wand2 className="h-3 w-3" />{issue.fix}</Button>
          </div>)}
        </div>;
      })}
      <p className="text-xs text-muted-foreground">Quick fixes update the saved recap. Extending a cut includes more source footage; verify it against your movie.</p>
    </>}
  </div>;
}