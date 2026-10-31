"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/content-core";
import { useRun } from "../_components/use-run";
import { savePopularAction } from "./actions";

export function PopularCard({ items }: { items: string[] }) {
  const { pending, run } = useRun();
  const [text, setText] = useState(items.join("\n"));
  const list = [...new Set(text.split("\n").map((s) => s.trim()).filter(Boolean))];
  const dirty = JSON.stringify(list) !== JSON.stringify(items);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Popular searches</CardTitle>
        <CardDescription>Shown when a shopper opens search and on the no-results page. One per line, up to {LIMITS.popularItems}.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Textarea aria-label="Popular searches" rows={5} value={text} placeholder={"serum\nsunscreen"} onChange={(e) => setText(e.target.value)} />
          <Button type="button" className="self-start" disabled={pending || !dirty} onClick={() => run(() => savePopularAction(list), "Popular searches saved")}>Save popular searches</Button>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
