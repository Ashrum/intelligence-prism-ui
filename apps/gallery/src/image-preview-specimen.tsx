import { Button, ImagePreview } from "@ole/ui";
import { teachingFigures } from "./teacher-image-model";

const pictures = [teachingFigures.enhanced, teachingFigures.basic].map(({ src, alt, version }) =>
  ({ src, alt, name: "光的折射 · " + version + ".svg" }));

export default function ImagePreviewSpecimen({ state }: { state: string }) {
  const images = state === "single" ? pictures.slice(0, 1) : pictures;
  return <section data-stage-specimen="" className="mx-auto grid w-full min-w-0 max-w-xl gap-4 px-4 py-6 text-foreground">
    <h3 className="text-base font-medium">光的折射</h3>
    <div className="flex flex-wrap gap-4">
      {images.map((picture, index) => <ImagePreview key={picture.src} images={images} initialIndex={index}
        trigger={<Button type="button" variant="outline" className="h-auto max-w-full min-w-0 flex-1 basis-48 flex-col overflow-hidden p-2"
          aria-label={"预览" + picture.name}>
          <img className="w-full rounded-md" src={picture.src} alt={picture.alt} />
          <span className="text-xs text-muted-foreground">{picture.name}</span>
        </Button>} />)}
    </div>
  </section>;
}
