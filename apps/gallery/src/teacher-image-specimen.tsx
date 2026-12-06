import { useEffect, useReducer } from "react";
import { changeGeneration, createGeneration, imagePreset, teachingFigures, visibleVersions, type ImagePreset } from "./teacher-image-model";
import { TeachingImageWorkspace } from "./teaching-image-workspace";

function TeacherImageDemo({ preset }: { preset: ImagePreset }) {
  const [state, dispatch] = useReducer(changeGeneration, preset, createGeneration);
  const { stage, attempt, target } = state;

  useEffect(() => {
    if (stage === "accepted") {
      const timer = window.setTimeout(() => dispatch({ type: "generate", attempt }), 320);
      return () => window.clearTimeout(timer);
    }
    if (stage === "generating") {
      const start = performance.now();
      const duration = target === "basic" ? 6400 : 6800;
      const timer = window.setInterval(() => {
        const progress = (performance.now() - start) / duration;
        if (progress >= 1) {
          window.clearInterval(timer);
          dispatch({ type: "decode", attempt });
        } else {
          dispatch({ type: "progress", attempt, value: Math.min(progress, 0.98) });
        }
      }, 80);
      return () => window.clearInterval(timer);
    }
    if (stage === "decoding") {
      let active = true;
      const image = new Image();
      image.src = teachingFigures[target].src;
      void image.decode().then(() => {
        if (active) dispatch({ type: image.naturalWidth === 680 && image.naturalHeight === 425 ? "ready" : "failed", attempt });
      }, () => {
        if (active) dispatch({ type: "failed", attempt });
      });
      return () => { active = false; };
    }
  }, [stage, attempt, target]);

  return <TeachingImageWorkspace {...state} preset={preset} versions={visibleVersions(state)}
    onGenerate={version => dispatch({ type: "start", target: version })}
    onCancel={() => dispatch({ type: "cancel" })}
    onChoose={adopt => dispatch({ type: "choose", adopt })}
    onPreview={version => dispatch({ type: "preview", version })} />;
}

export default function TeacherImageSpecimen({ state = "synthesizing" }: { state?: string }) {
  const preset = imagePreset(state);
  return <TeacherImageDemo key={preset} preset={preset} />;
}
