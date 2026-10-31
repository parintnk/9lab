"use client";
import { Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { MAX_IMAGES } from "@/lib/catalog-admin";
import { ImageUploader } from "../../_components/image-uploader";
import { useRun } from "../../_components/use-run";
import { DragHandle, SortableArea, useOrdered, useSortableItem } from "../../_components/sortable";
import { addImagesAction, removeImageAction, reorderImagesAction } from "../actions";

function Photo({ src, index, name, pending, onRemove }: { src: string; index: number; name: string; pending: boolean; onRemove: () => void }) {
  const { ref, style, handle } = useSortableItem(src);
  return (
    <li ref={ref} style={style} className="flex flex-col gap-2">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- our own /uploads files */}
        <img src={src} alt={`${name}, photo ${index + 1}`} draggable={false} className="aspect-square w-full rounded-lg border object-cover" />
        {index === 0 && <Badge className="absolute top-2 left-2">Cover</Badge>}
        <DragHandle handle={handle} label={`Drag photo ${index + 1} to reorder`} className="absolute top-1.5 right-1.5 bg-background/80 backdrop-blur" />
      </div>
      <AlertDialog>
        <AlertDialogTrigger render={<Button size="sm" variant="outline" disabled={pending} className="self-start" />}><Trash2Icon data-icon="inline-start" />Remove</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this photo?</AlertDialogTitle>
            <AlertDialogDescription>It disappears from the product page.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onRemove}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

export function ImagesCard({ productId, name, images }: { productId: number; name: string; images: string[] }) {
  const router = useRouter();
  const { pending, run } = useRun();
  const refresh = () => router.refresh();
  const { items, move } = useOrdered(images);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Photos</CardTitle>
        <CardDescription>Drag the grip to reorder. The first photo is the cover. JPEG, PNG or WebP up to 8 MB; they are resized automatically. {images.length}/{MAX_IMAGES}</CardDescription>
        <div className="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
          <ImageUploader disabled={pending || images.length >= MAX_IMAGES}
            onUploaded={(urls) => run(() => addImagesAction(productId, urls), `${urls.length} photo${urls.length === 1 ? "" : "s"} added`, refresh)} />
        </div>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <Empty className="border"><EmptyHeader><EmptyTitle>No photos yet</EmptyTitle><EmptyDescription>Shoppers see a grey placeholder until you add one.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <SortableArea id="photos" ids={items} layout="grid" onMove={async (from, to) => {
            const next = move(from, to);
            if (next) { await run(() => reorderImagesAction(productId, next), ""); refresh(); } // refresh also snaps back if the save failed
          }}>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {items.map((src, i) => <Photo key={src} src={src} index={i} name={name} pending={pending} onRemove={() => run(() => removeImageAction(productId, i), "Photo removed", refresh)} />)}
            </ul>
          </SortableArea>
        )}
      </CardContent>
    </Card>
  );
}
