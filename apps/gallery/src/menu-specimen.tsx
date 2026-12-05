import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogPopup, AlertDialogTitle, Avatar, AvatarFallback, Badge, Button, Dialog,
  DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle, Menu, MenuCheckboxItem,
  MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@ole/ui";
import { Archive, ArchiveRestore, ArrowDownUp, Check, ChevronDown, Columns3, Eye, Flag, School, UserRound } from "lucide-react";
import { useRef, useState } from "react";

const specimenClassName =
  "mx-auto grid w-full min-w-0 max-w-lg gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground";

const account = {
  name: "王建国",
  initials: "王",
  institution: "启明实验学校",
  workspaces: [
    { id: "teacher", name: "教师工作台", role: "数学教师", scope: "教学任务、教学资源、批阅与学习支持" },
    { id: "school-admin", name: "学校管理员", role: "学校管理员", scope: "本校人员、组织与运行" },
  ],
} as const;

type AccountPanel = "profile" | "workspace";

function AccountMenu() {
  const [workspace, setWorkspace] = useState<(typeof account.workspaces)[number]>(account.workspaces[0]);
  const [panel, setPanel] = useState<AccountPanel>("profile");
  const [open, setOpen] = useState(false);
  const requestedPanel = useRef<AccountPanel | null>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const menuLabel = `${account.name} · 个人菜单`;

  return (
    <section aria-label="个人菜单示例" data-stage-specimen="" data-visual-scope="component" className={specimenClassName}>
      <div className="flex items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <h3 className="text-ui-action font-semibold"><span role="status">{workspace.name}</span></h3>
          <p className="text-ui-meta text-muted-foreground">{account.institution}</p>
        </div>
        <Menu onOpenChangeComplete={(menuOpen) => {
          if (menuOpen || !requestedPanel.current) return;
          setPanel(requestedPanel.current);
          requestedPanel.current = null;
          setOpen(true);
        }}>
          <MenuTrigger ref={menuTrigger} aria-label={menuLabel} render={<Button variant="ghost" size="icon-sm" />}>
            <Avatar className="size-7" aria-hidden="true"><AvatarFallback>{account.initials}</AvatarFallback></Avatar>
          </MenuTrigger>
          <MenuPopup align="end" aria-label={menuLabel} className="w-72 max-w-[calc(100vw-2rem)]" data-visual-scope="component">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar className="size-10" aria-hidden="true"><AvatarFallback>{account.initials}</AvatarFallback></Avatar>
              <div className="grid min-w-0 gap-0.5">
                <p className="text-ui-action font-semibold">{account.name}</p>
                <p className="text-ui-meta text-muted-foreground">{account.institution} · {workspace.role}</p>
              </div>
            </div>
            <MenuSeparator />
            <MenuItem closeOnClick onClick={() => { requestedPanel.current = "profile"; }}>
              <UserRound aria-hidden="true" />个人信息
            </MenuItem>
            <MenuItem closeOnClick onClick={() => { requestedPanel.current = "workspace"; }}>
              <School aria-hidden="true" />切换工作空间
            </MenuItem>
          </MenuPopup>
        </Menu>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup data-visual-scope="component" closeProps={{ "aria-label": "关闭对话框", ref: close }}
          initialFocus={close} finalFocus={menuTrigger}>
          <DialogHeader className="shrink-0 pe-14">
            <DialogTitle>{panel === "profile" ? "个人信息" : "切换工作空间"}</DialogTitle>
            <DialogDescription>{account.institution} · {account.name}</DialogDescription>
          </DialogHeader>
          <DialogPanel>
            {panel === "profile" ? (
              <dl className="grid gap-3 text-ui-body">
                <div><dt className="text-ui-meta text-muted-foreground">当前职责</dt><dd>{workspace.role}</dd></div>
                <div><dt className="text-ui-meta text-muted-foreground">工作范围</dt><dd>{workspace.scope}</dd></div>
              </dl>
            ) : (
              <div className="grid gap-2">
                {account.workspaces.map((choice) => {
                  const current = choice.id === workspace.id;
                  return (
                    <Button key={choice.id} type="button" variant="outline" aria-current={current || undefined}
                      className="h-auto justify-start whitespace-normal py-2 text-start"
                      onClick={() => { setWorkspace(choice); setOpen(false); }}>
                      <School aria-hidden="true" />
                      <span className="grid flex-1 gap-0.5">
                        <span>{choice.name}</span>
                        <span className="text-ui-meta text-muted-foreground">{choice.scope}</span>
                      </span>
                      {current && <Check aria-hidden="true" />}
                    </Button>
                  );
                })}
              </div>
            )}
          </DialogPanel>
        </DialogPopup>
      </Dialog>
    </section>
  );
}

function PaperActions() {
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const archiveRequested = useRef(false);
  const [showDetails, setShowDetails] = useState(false);
  const [needsReview, setNeedsReview] = useState(false);
  const [archived, setArchived] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <section aria-label="试卷操作示例" data-stage-specimen="" className={specimenClassName}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="grid min-w-0 gap-1">
          <h3 className="text-ui-action font-semibold">一次函数单元测验</h3>
          <p className="text-ui-meta text-muted-foreground">八年级（2）班 · 数学</p>
        </div>
        <Menu onOpenChangeComplete={(open) => {
          if (!open && archiveRequested.current) {
            archiveRequested.current = false;
            setConfirmOpen(true);
          }
        }}>
          <MenuTrigger ref={menuTrigger} render={<Button variant="outline" size="sm" />}>
            试卷操作 <ChevronDown aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end" className="min-w-40" aria-label="试卷操作">
            <MenuGroup>
              <MenuGroupLabel>批阅</MenuGroupLabel>
              <MenuItem onClick={() => setShowDetails((visible) => !visible)}>
                <Eye aria-hidden="true" />{showDetails ? "收起试卷信息" : "查看试卷信息"}
              </MenuItem>
              <MenuItem disabled={archived} onClick={() => setNeedsReview((review) => !review)}>
                <Flag aria-hidden="true" />{needsReview ? "取消复核标记" : "标记待复核"}
              </MenuItem>
            </MenuGroup>
            <MenuSeparator />
            <MenuGroup>
              <MenuGroupLabel>归档</MenuGroupLabel>
              {archived ? (
                <MenuItem onClick={() => setArchived(false)}>
                  <ArchiveRestore aria-hidden="true" />恢复试卷
                </MenuItem>
              ) : (
                <MenuItem variant="destructive" closeOnClick onClick={() => { archiveRequested.current = true; }}>
                  <Archive aria-hidden="true" />归档试卷
                </MenuItem>
              )}
            </MenuGroup>
          </MenuPopup>
        </Menu>
      </div>
      <div className="flex items-center justify-between gap-3" role="status">
        <span className="text-ui-meta text-muted-foreground">试卷状态</span>
        <Badge variant={archived ? "secondary" : needsReview ? "warning" : "outline"}>
          {archived ? "已归档" : needsReview ? "待复核" : "待批阅"}
        </Badge>
      </div>
      {showDetails && <dl className="grid grid-cols-[1fr_auto] gap-2 border-t border-border pt-3 text-ui-meta">
        <dt className="text-muted-foreground">答卷</dt>
        <dd className="text-end tabular-nums">28 份</dd>
        <dt className="text-muted-foreground">卷面总分</dt>
        <dd className="text-end tabular-nums">100 分</dd>
      </dl>}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogPopup initialFocus={cancel} finalFocus={menuTrigger}>
          <AlertDialogHeader>
            <AlertDialogTitle>归档试卷？</AlertDialogTitle>
            <AlertDialogDescription>
              「一次函数单元测验」将移出待批阅清单。可从试卷操作菜单恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose ref={cancel} render={<Button variant="outline" />}>取消</AlertDialogClose>
            <AlertDialogClose render={<Button variant="destructive" />} onClick={() => setArchived(true)}>
              确认归档
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </section>
  );
}

const gradeRows = [
  { seat: 1, name: "林安琪", score: 86, objective: 38, subjective: 48 },
  { seat: 2, name: "陈书言", score: 94, objective: 42, subjective: 52 },
  { seat: 3, name: "周雨桐", score: 79, objective: 35, subjective: 44 },
] as const;

type GradeRow = (typeof gradeRows)[number];
type GradeColumn = { id: Exclude<keyof GradeRow, "name">; label: string };

const scoreColumns = [
  { id: "score", label: "总分" },
  { id: "objective", label: "客观题" },
  { id: "subjective", label: "主观题" },
] as const satisfies readonly GradeColumn[];

type VisibleColumn = (typeof scoreColumns)[number]["id"];

const sortChoices = {
  seat: { label: "按座号", column: "seat", direction: "ascending", compare: (a: GradeRow, b: GradeRow) => a.seat - b.seat },
  scoreHigh: { label: "总分从高到低", column: "score", direction: "descending", compare: (a: GradeRow, b: GradeRow) => b.score - a.score },
  scoreLow: { label: "总分从低到高", column: "score", direction: "ascending", compare: (a: GradeRow, b: GradeRow) => a.score - b.score },
} as const;

type GradeSort = keyof typeof sortChoices;

function GradeTable({ columns, rows, sort }: {
  columns: readonly GradeColumn[];
  rows: readonly GradeRow[];
  sort?: (typeof sortChoices)[GradeSort];
}) {
  return (
    <Table aria-label="一次函数单元测验成绩" className="table-fixed border-b border-border">
      <TableHeader className="bg-muted">
        <TableRow>
          <TableHead scope="col" className="whitespace-normal px-2">姓名</TableHead>
          {columns.map(({ id, label }) => <TableHead key={id} scope="col" className="whitespace-normal px-2 text-end"
            aria-sort={sort?.column === id ? sort.direction : undefined}>{label}</TableHead>)}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => <TableRow key={row.seat}>
          <TableCell className="whitespace-normal px-2 font-medium">{row.name}</TableCell>
          {columns.map(({ id }) => <TableCell key={id} className="px-2 text-end tabular-nums">{row[id]}</TableCell>)}
        </TableRow>)}
      </TableBody>
    </Table>
  );
}

function ScoreColumns() {
  const [visible, setVisible] = useState<VisibleColumn[]>(["score", "objective"]);

  return (
    <section aria-label="成绩表列显隐示例" data-stage-specimen="" className={specimenClassName}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-ui-action font-semibold">一次函数测验成绩</h3>
        <Menu>
          <MenuTrigger render={<Button variant="outline" size="sm" />}>
            <Columns3 aria-hidden="true" />显示列 <ChevronDown aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end" aria-label="显示列">
            <MenuGroup>
              <MenuGroupLabel>成绩列</MenuGroupLabel>
              {scoreColumns.map(({ id, label }) => <MenuCheckboxItem key={id} checked={visible.includes(id)}
                closeOnClick={false} onCheckedChange={(checked) => setVisible((current) => (
                  checked ? [...current, id] : current.filter((column) => column !== id)
                ))}>
                {label}
              </MenuCheckboxItem>)}
            </MenuGroup>
          </MenuPopup>
        </Menu>
      </div>
      <GradeTable columns={scoreColumns.filter(({ id }) => visible.includes(id))} rows={gradeRows} />
    </section>
  );
}

function ScoreSort() {
  const [sort, setSort] = useState<GradeSort>("seat");
  const choice = sortChoices[sort];
  const rows = [...gradeRows].sort(choice.compare);

  return (
    <section aria-label="成绩表排序示例" data-stage-specimen="" className={specimenClassName}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-ui-action font-semibold">一次函数测验成绩</h3>
        <Menu>
          <MenuTrigger aria-label={`排序方式，当前${choice.label}`} render={<Button variant="outline" size="sm" />}>
            <ArrowDownUp aria-hidden="true" />{choice.label} <ChevronDown aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end" aria-label="排序方式">
            <MenuGroup>
              <MenuGroupLabel>排序方式</MenuGroupLabel>
              <MenuRadioGroup value={sort} onValueChange={(value: GradeSort) => setSort(value)}>
                {Object.entries(sortChoices).map(([value, { label }]) => <MenuRadioItem key={value} value={value} closeOnClick>
                  {label}
                </MenuRadioItem>)}
              </MenuRadioGroup>
            </MenuGroup>
          </MenuPopup>
        </Menu>
      </div>
      <GradeTable columns={[{ id: "seat", label: "座号" }, scoreColumns[0]]} rows={rows} sort={choice} />
    </section>
  );
}

export default function MenuSpecimen({ state }: { state: string }) {
  if (state === "account") return <AccountMenu />;
  if (state === "columns") return <ScoreColumns />;
  if (state === "sort") return <ScoreSort />;
  return <PaperActions />;
}
