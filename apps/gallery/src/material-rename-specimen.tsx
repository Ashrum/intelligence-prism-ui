import {
  Button, Card, CardHeader, CardPanel, CardTitle, Dialog, DialogClose,
  DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle,
  Field, FieldLabel, Input, Menu, MenuItem, MenuPopup, MenuTrigger,
} from "@ole/ui";
import { Ellipsis, FileText, Image, Pencil, Presentation } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

const materials = [
  { id: "slides", name: "一次函数图像课件", kind: "课件", Icon: Presentation },
  { id: "image", name: "截距示意图", kind: "图片", Icon: Image },
  { id: "handout", name: "一次函数读图练习", kind: "讲义", Icon: FileText },
];

function MaterialRow({ material }: { material: (typeof materials)[number] }) {
  const { kind, Icon } = material;
  const [name, setName] = useState(material.name);
  const [draft, setDraft] = useState(name);
  const [open, setOpen] = useState(false);
  const renameRequested = useRef(false);
  const selectOnFocus = useRef(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const nextName = draft.trim();
  const menuLabel = `${name}的更多操作`;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nextName) return;
    setName(nextName);
    setOpen(false);
  }

  return (
    <li className="flex min-w-0 items-center gap-3 py-3">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <p className="wrap-anywhere text-ui-body font-medium">{name}</p>
        <p className="text-ui-meta text-muted-foreground">{kind}</p>
      </div>
      <Menu onOpenChangeComplete={(menuOpen) => {
        if (menuOpen || !renameRequested.current) return;
        renameRequested.current = false;
        setDraft(name);
        selectOnFocus.current = true;
        setOpen(true);
      }}>
        <MenuTrigger ref={menuTrigger} aria-label={menuLabel} render={<Button variant="ghost" size="icon-sm" />}>
          <Ellipsis aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align="end" aria-label={menuLabel} data-visual-scope="component">
          <MenuItem closeOnClick onClick={() => { renameRequested.current = true; }}>
            <Pencil aria-hidden="true" />重命名
          </MenuItem>
        </MenuPopup>
      </Menu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup initialFocus={nameInput} finalFocus={menuTrigger} data-visual-scope="component"
          closeProps={{ "aria-label": "关闭对话框" }}>
          <DialogHeader className="shrink-0 pe-14">
            <DialogTitle>重命名教学资料</DialogTitle>
          </DialogHeader>
          <form className="contents" onSubmit={save}>
            <DialogPanel>
              <Field name="materialName">
                <FieldLabel>资料名称</FieldLabel>
                <Input ref={nameInput} required value={draft} onValueChange={setDraft} onFocus={(event) => {
                  if (!selectOnFocus.current) return;
                  selectOnFocus.current = false;
                  event.currentTarget.select();
                }} />
              </Field>
            </DialogPanel>
            <DialogFooter className="shrink-0">
              <DialogClose render={<Button type="button" variant="outline" />}>取消</DialogClose>
              <Button type="submit" disabled={!nextName}>保存</Button>
            </DialogFooter>
          </form>
        </DialogPopup>
      </Dialog>
    </li>
  );
}

export default function MaterialRenameSpecimen({ state }: { state: string }) {
  if (state !== "rename") return null;

  return (
    <Card className="mx-auto w-full min-w-0 max-w-lg" data-stage-specimen="" data-visual-scope="component">
      <CardHeader><CardTitle render={<h3 />}>教学资料</CardTitle></CardHeader>
      <CardPanel>
        <ul aria-label="教学资料" className="divide-y divide-border border-t border-border">
          {materials.map((material) => <MaterialRow key={material.id} material={material} />)}
        </ul>
      </CardPanel>
    </Card>
  );
}
