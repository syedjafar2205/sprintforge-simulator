import React from "react";
import { CodingArenaClient } from "../../components/challenges/CodingArenaClient";
import { INTERVIEW_BANK_ALL } from "../../domain/interview-bank-60";

export default function CodingArenaPage() {
  const publicBank = INTERVIEW_BANK_ALL.map((q) => ({
    ...q,
    referenceSolution: "",
  }));
  return <CodingArenaClient publicBank={publicBank} />;
}
