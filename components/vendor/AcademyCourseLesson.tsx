"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeft, ArrowRight, Check, ExternalLink } from "lucide-react";
import { type TutorialName } from "@/lib/vendor/tutorial-catalog";
import { type LessonProgress } from "@/lib/vendor/tutorial-progress";
import { courseStep, recordCourseStep } from "@/lib/vendor/course-lesson";
import s from "./tutorial-course.module.css";
import lessonStyles from "./academy-lesson.module.css";

type Props = {
  name: TutorialName;
  progress: LessonProgress | undefined;
  onProgress: (name: TutorialName, progress: LessonProgress) => void;
  headingId: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onReturn: () => void;
};

export default function AcademyCourseLesson({ name, progress, onProgress, headingId, headingRef, onReturn }: Props) {
  const [stepId, setStepId] = useState(progress?.stepId);
  const [finished, setFinished] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const { lesson, index, step, lead, more, url } = courseStep(name, stepId);
  const reviewed = progress?.reviewed ?? [];
  const total = lesson.steps.length;
  const complete = reviewed.length === total;

  useEffect(() => {
    if (focusStep.current) {
      stepHeading.current?.focus();
      focusStep.current = false;
    }
  }, [stepId, finished]);

  function move(destination: number, markReviewed = false) {
    const next = lesson.steps[Math.min(total - 1, Math.max(0, destination))];
    const saved = recordCourseStep(name, progress, step.id, next.id, markReviewed, Date.now());
    const done = markReviewed && destination >= total && saved.complete;
    const firstUnread = markReviewed && destination >= total && !done
      ? lesson.steps.find(item => !saved.reviewed.includes(item.id))
      : undefined;
    if (firstUnread) saved.stepId = firstUnread.id;
    focusStep.current = saved.stepId !== stepId || done !== finished;
    setStepId(saved.stepId);
    setFinished(done);
    onProgress(name, saved);
  }

  return <>
    <header className={lessonStyles.hero}>
      <div>
        <p className={s.eyebrow}>{lesson.category} · {lesson.duration}</p>
        <h2 id={headingId} ref={headingRef} tabIndex={-1}>{lesson.label}</h2>
        <p>{lesson.description}</p>
      </div>
      <div className={lessonStyles.meter}>
        <span aria-live="polite">{reviewed.length} of {total} steps reviewed</span>
        <progress aria-label="Reviewed lesson steps" value={reviewed.length} max={total}/>
      </div>
    </header>

    <div className={lessonStyles.layout}>
      <nav className={lessonStyles.outline} aria-label="Lesson steps">
        <ol>{lesson.steps.map((item, i) =>
          <li key={item.id}>
            <button type="button" aria-current={i === index && !finished ? "step" : undefined}
              onClick={() => move(i)}>
              <span className={lessonStyles.number}>{reviewed.includes(item.id)
                ? <><Check size={13} aria-hidden="true"/><span className={s.srOnly}>Reviewed</span></> : i + 1}</span>
              <span>{item.title}</span>
            </button>
          </li>)}</ol>
      </nav>

      {finished ? <section className={lessonStyles.stepCard} aria-labelledby={headingId + "-step"}>
        <p className={s.eyebrow}>LESSON REVIEWED</p>
        <h3 ref={stepHeading} id={headingId + "-step"} tabIndex={-1}>You’ve reviewed every step.</h3>
        <p>{lesson.outcome}</p>
        <p className={lessonStyles.small}>This records course progress, not changes to your store.</p>
        <button type="button" className={lessonStyles.primary} onClick={onReturn}>Back to lessons <ArrowRight size={16} aria-hidden="true"/></button>
      </section> : <section className={lessonStyles.stepCard} aria-labelledby={headingId + "-step"}>
        <p className={s.eyebrow}>STEP {index + 1} OF {total}</p>
        <h3 ref={stepHeading} id={headingId + "-step"} tabIndex={-1}>{step.title}</h3>
        <p>{lead}</p>
        <div className={lessonStyles.checkpoint}><Check size={17} aria-hidden="true"/><div><strong>What to check</strong><p>{step.check}</p></div></div>

        {(more || index === 0 || step.note) && <details key={step.id} className={lessonStyles.details}>
          <summary>Tips for this step</summary>
          {more && <p>{more}</p>}
          {index === 0 && <><p>{lesson.prepare}</p><p>{lesson.access}</p></>}
          {step.note && <p>{step.note}</p>}
        </details>}

        <div className={lessonStyles.workspace}>
          <div><strong>Try it in LinkWe</strong><p>Look for {step.where}.</p></div>
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={"Open " + lesson.workspace + " in a new tab"}>
            Open workspace <ExternalLink size={15} aria-hidden="true"/>
          </a>
        </div>
        <details key={step.id + "-help"} className={lessonStyles.details}>
          <summary>Can’t find it?</summary><p>{step.fallback}</p>
        </details>

        <div className={lessonStyles.actions}>
          <button type="button" className={lessonStyles.secondary} disabled={index === 0} onClick={() => move(index - 1)}><ArrowLeft size={16} aria-hidden="true"/> Previous</button>
          <button type="button" className={lessonStyles.primary} onClick={() => move(index + 1, true)}>
            {complete && index === total - 1 ? "Finish lesson" : index === total - 1 ? "Mark reviewed" : "Mark reviewed & continue"} <ArrowRight size={16} aria-hidden="true"/>
          </button>
        </div>
      </section>}
    </div>
  </>;
}
