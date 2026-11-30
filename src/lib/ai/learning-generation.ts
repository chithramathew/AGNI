"use client";
import { z } from "zod";
import { generateWithMode } from "@/lib/hybrid-ai";
import { useAgniStore } from "@/lib/store";
export const quizQuestionSchema = z.object({question:z.string().min(1),options:z.array(z.string().min(1)).length(4),answerIndex:z.number().int().min(0).max(3),explanation:z.string().min(1)});
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export const flashcardSchema = z.object({front:z.string().min(1),back:z.string().min(1)});
export const planSchema = z.object({title:z.string(),duration:z.string(),objectives:z.array(z.string()),materials:z.array(z.string()),plan:z.array(z.object({phase:z.string(),minutes:z.number().positive(),teacher:z.string(),student:z.string()})).min(1),misconceptions:z.array(z.object({misconception:z.string(),remedy:z.string()})),homework:z.string(),differentiation:z.object({support:z.string(),stretch:z.string()})});
export function validatedJson<T>(raw:string,schema:z.ZodType<T>):T {
  const clean=raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return schema.parse(JSON.parse(clean));
}
export async function learningGenerate(system:string,prompt:string,cloudOnly=false) {
  const state=useAgniStore.getState();
  if(cloudOnly && state.aiMode==="local") throw new Error("Local-only mode does not permit cloud generation.");
  const outcome=await generateWithMode({mode:cloudOnly?"cloud":state.aiMode,messages:[{role:"system",content:system},{role:"user",content:prompt}],remoteConfig:{onDeviceEnabled:state.remoteConfig.onDeviceEnabled,charBudget:state.remoteConfig.onDeviceCharBudget}});
  if(!outcome.ok) throw new Error(outcome.refused);
  return outcome.result;
}
