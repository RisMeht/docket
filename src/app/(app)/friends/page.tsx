"use client";

import { PageHeading } from "@/components/page-heading";
import { FriendsTab } from "@/components/rewards/friends-tab";
import { LeagueTab } from "@/components/rewards/league-tab";

export default function FriendsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading title="Friends" subtitle="Add friends, keep buddy streaks and cheer each other on" />
      <FriendsTab league={<LeagueTab />} />
    </div>
  );
}
