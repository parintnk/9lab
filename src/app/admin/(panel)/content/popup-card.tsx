"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS, type Popup, type Social } from "@/lib/content-core";
import { useRun } from "../_components/use-run";
import { savePopupAction, saveSocialAction } from "./actions";

export function PopupCard({ popup }: { popup: Popup }) {
  const { pending, run } = useRun();
  const [f, setF] = useState(popup);
  const set = <K extends keyof Popup>(k: K, v: Popup[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(popup);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome popup</CardTitle>
        <CardDescription>Shown on the home page to visitors who aren&apos;t signed in. Closing it hides it for 7 days; rewriting it shows it again.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); run(() => savePopupAction(f), "Popup saved"); }}>
          <FieldGroup>
            <Field orientation="horizontal">
              <Switch id="popup-on" checked={f.enabled} onCheckedChange={(v) => set("enabled", v)} />
              <FieldLabel htmlFor="popup-on">Show the popup</FieldLabel>
            </Field>
            <Field>
              <FieldLabel htmlFor="popup-title">Title</FieldLabel>
              <Input id="popup-title" value={f.title} maxLength={LIMITS.popupTitle} required onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="popup-text">Text</FieldLabel>
              <Textarea id="popup-text" rows={3} value={f.text} maxLength={LIMITS.popupText} required onChange={(e) => set("text", e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="popup-button">Button label</FieldLabel>
                <Input id="popup-button" value={f.button} maxLength={LIMITS.popupButton} required onChange={(e) => set("button", e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="popup-link">Button link</FieldLabel>
                <Input id="popup-link" value={f.link} maxLength={300} required onChange={(e) => set("link", e.target.value)} />
                <FieldDescription>/login, /products or an https:// link.</FieldDescription>
              </Field>
            </div>
            <Button type="submit" disabled={pending || !dirty} className="self-start">Save popup</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

export function SocialCard({ social }: { social: Social }) {
  const { pending, run } = useRun();
  const [f, setF] = useState(social);
  const dirty = JSON.stringify(f) !== JSON.stringify(social);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Social links</CardTitle>
        <CardDescription>Shown in the footer. Leave one empty to hide it.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => { e.preventDefault(); run(() => saveSocialAction(f), "Social links saved"); }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="ig">Instagram</FieldLabel>
              <Input id="ig" value={f.instagram} placeholder="https://www.instagram.com/…" maxLength={300} onChange={(e) => setF({ ...f, instagram: e.target.value })} />
            </Field>
            <Field>
              <FieldLabel htmlFor="line">LINE</FieldLabel>
              <Input id="line" value={f.line} placeholder="https://lin.ee/…" maxLength={300} onChange={(e) => setF({ ...f, line: e.target.value })} />
            </Field>
            <Button type="submit" disabled={pending || !dirty} className="self-start">Save social links</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
