import React from "react";
import { ScreenLoaderCard } from "../components/roleloop/ScreenLoader";

export default function GlobalLoading() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 screen-loader-backdrop">
      <ScreenLoaderCard label="Loading RoleLoop workspace..." />
    </div>
  );
}
