import {
  Button, Card, CardHeader, CardPanel, CardTitle, Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow, type ButtonProps,
} from "@ole/ui";
import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { galleryHref } from "./gallery-routes";

type ButtonVariant = NonNullable<ButtonProps["variant"]>;

const variants = [
  { variant: "default", label: "保存" },
  { variant: "outline", label: "预览" },
  { variant: "secondary", label: "复制" },
  { variant: "ghost", label: "取消" },
  { variant: "link", label: "目录" },
  { variant: "destructive", label: "移除" },
  { variant: "destructive-outline", label: "清空" },
  { variant: "ai", label: "生成" },
  { variant: "magenta", label: "接管" },
] as const satisfies readonly { variant: ButtonVariant; label: string }[];

const states = [
  { value: "default", label: "默认" },
  { value: "loading", label: "加载中" },
  { value: "disabled", label: "禁用" },
] as const;

type ButtonState = (typeof states)[number]["value"];

function ButtonStateExample({ variant, label, state, onActivate }: {
  variant: ButtonVariant;
  label: string;
  state: ButtonState;
  onActivate: (label: string) => void;
}) {
  const link = variant === "link";

  return (
    <Button
      size="sm"
      variant={variant}
      loading={state === "loading"}
      disabled={state === "disabled"}
      render={link ? <a href={galleryHref("?view=library&group=component")} /> : undefined}
      aria-label={link ? "组件目录" : undefined}
      data-button-state={state}
      data-button-variant={variant}
      onClick={link ? undefined : () => onActivate(label)}
    >
      {label}
    </Button>
  );
}

export default function ButtonStates({ overview = false }: { overview?: boolean }) {
  const titleId = useId();
  const [receipt, setReceipt] = useState("");
  const [markedForRemoval, setMarkedForRemoval] = useState(false);

  function activate(label: string) {
    setReceipt(`已触发“${label}”示例。`);
  }

  const feedback = <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground">{receipt}</p>;

  if (overview) {
    return (
      <section aria-labelledby={titleId} data-button-state-overview="" className="grid min-w-0 gap-2">
        <h4 id={titleId} className="text-ui-meta font-medium">按钮状态</h4>
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <dl className="flex flex-wrap items-start gap-x-5 gap-y-2">
            {states.map(({ value, label }) => (
              <div key={value} className="grid gap-1">
                <dt className="text-ui-meta text-muted-foreground">{label}</dt>
                <dd><ButtonStateExample variant="default" label="保存" state={value} onActivate={activate} /></dd>
              </div>
            ))}
          </dl>
          <Button size="sm" variant="link" render={<a href={galleryHref("?view=specimen&state=states#button")} />}>
            全部交互状态
          </Button>
        </div>
        {feedback}
      </section>
    );
  }

  return (
    <Card render={<section />} aria-labelledby={titleId} data-stage-specimen="" data-button-states=""
      className="mx-auto w-full min-w-0 max-w-2xl">
      <CardHeader className="px-3 py-3 sm:px-5">
        <CardTitle id={titleId} render={<h3 />} className="text-ui-body">按钮状态对照</CardTitle>
      </CardHeader>
      <CardPanel className="grid min-w-0 gap-3 px-3 pt-0 pb-3 sm:px-5">
        <div className="grid gap-2">
          <p className="text-ui-meta text-muted-foreground">按 Tab 查看焦点环，用鼠标悬停或按住按钮观察状态变化。</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" focusMode="outer" data-button-focus="outer" onClick={() => activate("外焦点")}>外焦点</Button>
            <Button size="sm" focusMode="inset" data-button-focus="inset" onClick={() => activate("内焦点")}>内焦点</Button>
            <Button size="sm" variant="destructive" aria-pressed={markedForRemoval} onClick={() => {
              setMarkedForRemoval(!markedForRemoval);
              setReceipt(markedForRemoval ? "已取消草稿的移除标记。" : "已标记草稿待移除。");
            }}>标记移除</Button>
          </div>
          {feedback}
        </div>
        <Table aria-label="按钮变体的默认、加载中与禁用状态">
          <TableHeader className="bg-muted">
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="h-8 px-1.5 text-ui-meta">变体</TableHead>
              {states.map(({ value, label }) => <TableHead key={value} scope="col" className="h-8 px-1.5 text-ui-meta">{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {variants.map(({ variant, label }) => (
              <TableRow key={variant} className="hover:bg-transparent">
                <TableHead scope="row" className="px-1.5 py-1.5 wrap-anywhere whitespace-normal font-mono text-ui-meta">
                  {variant}
                </TableHead>
                {states.map(({ value }) => (
                  <TableCell key={value} className="px-1.5 py-1.5">
                    <ButtonStateExample variant={variant} label={label} state={value} onActivate={activate} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow className="hover:bg-transparent">
              <TableHead scope="row" className="px-1.5 py-1.5 text-ui-meta">图标按钮</TableHead>
              {states.map(({ value }) => (
                <TableCell key={value} className="px-1.5 py-1.5">
                  <Button size="icon-sm" variant="outline" aria-label="添加作业"
                    loading={value === "loading"} disabled={value === "disabled"}
                    data-button-icon="" data-button-state={value} onClick={() => activate("添加作业")}>
                    {value !== "loading" && <Plus aria-hidden="true" />}
                  </Button>
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </CardPanel>
    </Card>
  );
}
