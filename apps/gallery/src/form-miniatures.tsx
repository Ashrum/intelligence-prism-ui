import { Card, Empty, EmptyHeader, EmptyMedia, EmptyTitle, Field, FieldDescription, FieldLabel, Input } from "@ole/ui";
import { FolderOpen } from "lucide-react";

export function EmptyMiniature() {
  return (
    <Card className="w-full max-w-56 rounded-(--ole-radius-floating) border-border">
      <Empty className="gap-0 px-3 py-3 md:py-3">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-2"><FolderOpen aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-ui-body">还没有教学资料</EmptyTitle>
        </EmptyHeader>
      </Empty>
    </Card>
  );
}

export function FieldMiniature() {
  return (
    <Card className="w-full max-w-60 rounded-(--ole-radius-floating) border-border p-3 text-start" aria-hidden="true">
      <Field className="gap-1.5">
        <FieldLabel nativeLabel={false} render={<span />} className="text-ui-meta">
          资料名称 <span className="font-normal text-muted-foreground">必填</span>
        </FieldLabel>
        <Input size="sm" readOnly render={({ className }) => (
          <span className={`${className} block truncate`}>一次函数读图练习</span>
        )} />
        <FieldDescription>学生会在教学资料列表中看到此名称。</FieldDescription>
      </Field>
    </Card>
  );
}
