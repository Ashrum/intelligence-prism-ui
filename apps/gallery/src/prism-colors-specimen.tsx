import { Badge, Button } from "@ole/ui";
import { Check, CircleAlert, FileText, Info, Sparkles, TriangleAlert, UserCheck, UserRoundPen } from "lucide-react";
import { Fragment, useId, useState } from "react";
import { PrismBrandSamples } from "./pack-a-demos";
import "./prism-colors-specimen.css";

const accents = [
  { hue: "blue", name: "曜蓝", use: "生成 AI 建议", token: "action.ai" },
  { hue: "magenta", name: "曜紫红", use: "人工接管", token: "accent.magenta.solidBg" },
  { hue: "lime", name: "青柠绿", use: "人工已核验", token: "status.positive.humanVerified" },
] as const;

const surfaces = [
  { layer: 0, label: "外壳", token: "surface.layer0" },
  { layer: 1, label: "内容／纸面", token: "surface.layer1" },
  { layer: 2, label: "辅助区", token: "surface.layer2" },
] as const;

const feedbackRoles = [
  { variant: "info", label: "同步提示", token: "feedback.info", Icon: Info },
  { variant: "success", label: "已保存", token: "feedback.success", Icon: Check },
  { variant: "warning", label: "待补素材", token: "feedback.warning", Icon: TriangleAlert },
  { variant: "error", label: "保存失败", token: "feedback.danger", Icon: CircleAlert },
] as const;

const reviewSteps = {
  ready: { label: "建议复核", detail: "核对原卷是否说明函数值与横坐标的关系。", variant: "review-recommended", Icon: TriangleAlert },
  suggested: { label: "AI 建议通过", detail: "已识别关键理由：横坐标为 0 时，纵坐标也为 0。", variant: "ai-suggested", Icon: Sparkles },
  manual: { label: "必须处理", detail: "王老师已接管，请对照原卷确认讲评要点。", variant: "action-required", Icon: UserRoundPen },
  verified: { label: "人工已核验", detail: "王老师 · 本次复核 · 原卷第 2 题", variant: "human-verified", Icon: UserCheck },
} as const;

type ReviewStep = keyof typeof reviewSteps;

function TokenPath({ token }: { token: string }) {
  return <code>{token.split(".").map((part, index) => <Fragment key={`${index}-${part}`}>
    {index > 0 && <>.<wbr /></>}{part}
  </Fragment>)}</code>;
}

function ColorReference() {
  const titleId = useId();

  return <section className="prism-colors-reference" aria-labelledby={titleId}>
    <h3 id={titleId} className="text-ui-action font-semibold">语义用色</h3>
    <div className="prism-colors-reference-grid">
      <div className="prism-colors-reference-group">
        <h4 className="text-ui-meta font-semibold">品牌强调的应用</h4>
        <dl className="prism-colors-role-list">
          {accents.map(({ hue, name, use, token }) => <div key={hue} className="prism-colors-accent-role">
            <dt><span className="prism-colors-swatch" data-prism-swatch={hue} aria-hidden="true" />{name}<span>{use}</span></dt>
            <dd><TokenPath token={token} /></dd>
          </div>)}
        </dl>
      </div>
      <div className="prism-colors-reference-group">
        <h4 className="text-ui-meta font-semibold">表面与前景</h4>
        <dl className="prism-colors-role-list">
          {surfaces.map(({ layer, label, token }) => <div key={layer} className="prism-colors-role">
            <dt><span className="prism-colors-swatch" data-prism-surface={layer} aria-hidden="true" />{label}</dt>
            <dd><TokenPath token={token} /></dd>
          </div>)}
          <div className="prism-colors-foreground-row">
            <dt>正文<TokenPath token="text.primary" /></dt>
            <dd>辅助文字<TokenPath token="text.muted" /></dd>
          </div>
        </dl>
      </div>
      <div className="prism-colors-reference-group">
        <h4 className="text-ui-meta font-semibold">动作与反馈</h4>
        <dl className="prism-colors-role-list">
          <div className="prism-colors-role">
            <dt><span className="prism-colors-swatch" data-prism-swatch="primary" aria-hidden="true" />主动作</dt>
            <dd><TokenPath token="action.primary" /></dd>
          </div>
          {feedbackRoles.map(({ variant, label, token, Icon }) => <div key={variant} className="prism-colors-feedback-role">
            <dt><Badge variant={variant}><Icon aria-hidden="true" />{label}</Badge></dt>
            <dd><TokenPath token={token} /></dd>
          </div>)}
        </dl>
      </div>
    </div>
  </section>;
}

export default function PrismColorsSpecimen({ state }: { state: string }) {
  const titleId = useId();
  const [step, setStep] = useState<ReviewStep>("ready");
  const [saved, setSaved] = useState(false);
  const paper = state === "paper";
  const context = paper || state === "dark" ? "dark" : "light";
  const { label, detail, variant, Icon } = reviewSteps[step];

  function changeReview(next: ReviewStep) {
    setStep(next);
    setSaved(false);
  }

  return <section className="prism-colors-specimen" aria-labelledby={titleId} data-stage-specimen=""
    data-prism-colors-specimen={paper ? "paper" : context} data-ole-context={context}>
    <div className="prism-colors-workbench" data-prism-surface="0">
      <header className="prism-colors-workbench-header">
        <div>
          <p className="prism-colors-meta">八年级（2）班 · 数学随堂练习</p>
          <h3 id={titleId} className="text-ui-title font-semibold">一次函数讲评单</h3>
        </div>
        <Button size="sm" onClick={() => setSaved(true)}>保存草稿</Button>
      </header>
      <div className="prism-colors-workbench-grid">
        <article className="prism-colors-paper" data-prism-surface="1" data-ole-context={paper ? "paperForcedLight" : undefined}>
          <p className="prism-colors-paper-label prism-colors-meta"><FileText aria-hidden="true" />原卷 · 第 2 题</p>
          <h4 className="text-ui-action font-semibold">说明函数图像经过原点的理由</h4>
          <p className="text-ui-body">学生作答：横坐标为 0 时，函数值也是 0，因此图像经过原点。</p>
        </article>
        <section className="prism-colors-review" data-prism-surface="2" aria-label="讲评复核">
          <div className="prism-colors-review-result" aria-live="polite" aria-atomic="true">
            <Badge variant={variant}><Icon aria-hidden="true" />{label}</Badge>
            <p className="text-ui-body">{detail}</p>
          </div>
          <div className="prism-colors-review-actions">
            <Button size="sm" variant="ai" disabled={step !== "ready"} onClick={() => changeReview("suggested")}>
              <Sparkles aria-hidden="true" />生成 AI 建议
            </Button>
            <Button size="sm" variant="magenta" disabled={step === "verified"}
              onClick={() => changeReview(step === "manual" ? "verified" : "manual")}>
              <UserRoundPen aria-hidden="true" />{step === "manual" ? "确认核验" : "人工接管"}
            </Button>
          </div>
        </section>
      </div>
      <div className="prism-colors-receipt prism-colors-meta" role="status">
        {saved ? <Badge variant="success"><Check aria-hidden="true" />讲评单草稿已保存</Badge> : "讲评单草稿仅在本次预览保留"}
      </div>
    </div>
    <PrismBrandSamples />
    <ColorReference />
  </section>;
}
