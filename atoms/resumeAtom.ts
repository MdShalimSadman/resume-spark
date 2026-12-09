import { atom } from "jotai";
import { IResumeData } from "@/types/resumeTypes";

export const analyzedResumeAtom = atom<IResumeData | null>(null);
