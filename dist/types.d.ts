/**
 * Types for GTM (Go-to-Market) blueprint and JTBD canvas generated from brand + brief.
 */
/** Jobs-to-be-Done canvas: job performer, focus job, job stories, outcomes, circumstances, aspirations. */
export interface GtmJtbdCanvas {
    jobPerformer: string;
    focusJob: string;
    jobStories: Array<{
        when: string;
        wantTo: string;
        soICan: string;
    }>;
    successCriteria: string[];
    circumstances?: string[];
    aspirations?: string[];
}
/** 1-page GTM style: prospects, leads, customers. */
export interface GtmOnePageStyle {
    prospects?: string;
    leads?: string;
    customers?: string;
}
/** Micro SaaS checklist (optional). */
export interface GtmMicroSaaSChecklist {
    coreResult?: string;
    ahaMoment?: string;
    targetMarket?: string;
    userVsBuyer?: string;
    primaryChannel?: string;
    primaryRepurposing?: string;
    onboarding?: string;
    usp?: string;
    pseoModifier?: string;
}
/** Full GTM blueprint returned by generateGtmStrategy. */
export interface GtmBlueprint {
    targetMarket: string;
    /** ICP: job title + industry + tech stack. */
    positioning: string;
    primaryChannel: "LinkedIn" | "X";
    /**
     * Optional supporting channels (up to 2) that complement the primary,
     * e.g. TikTok, Instagram, YouTube, Facebook, or the other of LinkedIn/X.
     */
    supportingChannels?: string[];
    onePageStyle?: GtmOnePageStyle;
    contentEngineFocus: string[];
    /** 2–3 repurposing tactics, e.g. Quote-Mining, Evergreen Recycling, Thread-to-Post. */
    microSaaSChecklist?: GtmMicroSaaSChecklist;
    /** Jobs-to-be-Done canvas (killer feature). */
    jtbd: GtmJtbdCanvas;
}
