import React from "react";
import { QualifierClient } from "../../components/qualifier/QualifierClient";
import { getQualifierWeekInfo } from "../../domain/qualifier-public";
import { QUALIFIER_ALL_QUESTIONS } from "../../domain/qualifier-tests";
import {
  getQualifierMocksForWeek,
  redactQualifierMock,
} from "../../domain/qualifier-weekly";

export const dynamic = "force-dynamic";

export default function QualifierTestPage() {
  const initialNowMs = Date.now();
  const weekInfo = getQualifierWeekInfo(initialNowMs);
  const initialMocks = getQualifierMocksForWeek(weekInfo.currentWeek).map(
    redactQualifierMock
  );
  const allRedactedQuestions = QUALIFIER_ALL_QUESTIONS.map((q) => ({
    id: q.id,
    mockNumber: q.mockNumber,
    section: q.section,
    topic: q.topic,
    companyTag: q.companyTag,
    difficulty: q.difficulty,
    prompt: q.prompt,
    codeSnippet: q.codeSnippet,
    options: q.options,
  }));

  return (
    <QualifierClient
      initialWeek={weekInfo.currentWeek}
      initialNowMs={initialNowMs}
      initialMocks={initialMocks}
      allRedactedQuestions={allRedactedQuestions}
    />
  );
}
