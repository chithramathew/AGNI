import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json(
    { error: "Legacy App Check token minting has been removed. Obtain tokens from the Firebase App Check SDK." },
    { status: 410 },
  );
}
