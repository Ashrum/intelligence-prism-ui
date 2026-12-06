import {
  Accordion, AccordionItem, AccordionPanel, AccordionTrigger, Button, Tabs, TabsList, TabsPanel, TabsTab, ToastProvider,
} from "@ole/ui";
import type { RefObject } from "react";
import { BookmarkStateSpecimen } from "./bookmark-state-specimen";
import { galleryHref } from "./gallery-routes";
import { BasicControlStates, ButtonExamples } from "./pack-a-demos";

export function ControlExamples({ buttons, startTab }: { buttons: boolean; startTab?: RefObject<HTMLButtonElement | null> }) {
  return (
    <div className="controls-pilot-content">
      <Tabs defaultValue={buttons ? "buttons" : "states"}>
        <TabsList aria-label="Control examples">
          <TabsTab value="states" ref={buttons ? undefined : startTab}>Control states</TabsTab>
          <TabsTab value="buttons" ref={buttons ? startTab : undefined}>Buttons</TabsTab>
        </TabsList>
        <TabsPanel value="states">
          <BasicControlStates />
        </TabsPanel>
        <TabsPanel value="buttons">
          <ToastProvider toastManager={undefined}><ButtonExamples /></ToastProvider>
        </TabsPanel>
      </Tabs>
      <Accordion aria-label="Assignment help">
        <AccordionItem value="visibility">
          <AccordionTrigger>Who can see a draft?</AccordionTrigger>
          <AccordionPanel>Draft assignments stay private until you share them.</AccordionPanel>
        </AccordionItem>
      </Accordion>
      <div className="pilot-form-links" lang="zh">
        <Button variant="link" size="sm" render={<a href={galleryHref("?view=specimen&state=draft#button")} />}>原位保存草稿</Button>
        <Button variant="link" size="sm" render={<a href={galleryHref("?fixture=form")} />}>评分规则表单</Button>
      </div>
    </div>
  );
}

export default function ControlsStage({ state }: { state: string }) {
  if (state !== "examples") return <BookmarkStateSpecimen />;
  return <div data-stage-specimen="" className="mx-auto w-full max-w-5xl rounded-lg border border-border bg-card p-5" lang="en">
    <ControlExamples buttons={new URLSearchParams(window.location.search).get("controls") === "buttons"} />
  </div>;
}
