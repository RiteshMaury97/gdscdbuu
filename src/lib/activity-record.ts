import type { PlatformId } from "@/lib/firestore-paths";

export type CentralActivityValue = {
  uid: string;
  memberName?: string;
  memberEmail?: string;
  platform: PlatformId;
  website: string;
  type: string;
  description: string;
  targetType?: string;
  targetId?: string;
  targetMemberUid?: string;
  correlationId?: string;
  success: boolean;
};

export function buildCentralActivityRecord(
  input: CentralActivityValue,
  eventId: string,
  createdAt: unknown,
  fallbackCorrelationId: string,
) {
  return {
    eventId,
    uid: input.uid,
    memberName: input.memberName ?? "",
    memberEmail: input.memberEmail ?? "",
    platform: input.platform,
    website: input.website,
    activityType: input.type,
    description: input.description,
    ...(input.targetType ? { targetType: input.targetType } : {}),
    ...(input.targetId ? { targetId: input.targetId } : {}),
    ...(input.targetMemberUid
      ? { targetMemberUid: input.targetMemberUid }
      : {}),
    correlationId: input.correlationId ?? fallbackCorrelationId,
    success: input.success,
    createdAt,
  };
}
