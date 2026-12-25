import assert from "node:assert/strict";
import dotenv from "dotenv";
import { MongoClient, ObjectId } from "mongodb";

dotenv.config();
const API = "http://localhost:8080";
const ORIGIN = "http://localhost:3000";
const s = Date.now();
const pw = "DashboardPass123!";
const email = (r) => `dash-${r}-${s}@example.com`;

const post = async (p, b, h = {}) => {
  const res = await fetch(`${API}${p}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, ...h },
    body: JSON.stringify(b),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  const sc = res.headers.get("set-cookie")?.split(/,(?=\s*[^;]+=)/).map(x => x.split(";")[0].trim()).find(x => x.startsWith("better-auth.session_token"));
  return { status: res.status, json, sc };
};
const req = async (method, p, b, h = {}) => {
  const res = await fetch(`${API}${p}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: ORIGIN, ...h },
    ...(b !== undefined ? { body: JSON.stringify(b) } : {}),
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
};
const authFor = async (e) => {
  const si = await post("/api/auth/sign-in/email", { email: e, password: pw });
  assert.equal(si.status, 200, JSON.stringify(si.json));
  const t = await req("GET", "/api/auth/token", undefined, { cookie: si.sc });
  return { user: si.json.user, token: t.json.token, h: { Authorization: `Bearer ${t.json.token}` } };
};

const client = new MongoClient(process.env.DATABASE_URL);
await client.connect();
const db = client.db();
const userIds = [];
const fundingIds = [];
const donationIds = [];

try {
  const adminEmail = email("admin"), donorEmail = email("donor"), volEmail = email("vol");

  // Create seed admin + donor + volunteer identities
  const seed = await post("/api/auth/sign-up/email", { name: "Dash Admin", email: adminEmail, password: pw });
  assert.equal(seed.status, 200);
  const seedId = new ObjectId(seed.json.user.id);
  userIds.push(seedId);
  await db.collection("user").updateOne({ _id: seedId }, { $set: { role: "admin" } });

  const donorSignup = await post("/api/auth/sign-up/email", { name: "Dash Donor", email: donorEmail, password: pw });
  assert.equal(donorSignup.status, 200);
  userIds.push(new ObjectId(donorSignup.json.user.id));

  const volSignup = await post("/api/auth/sign-up/email", { name: "Dash Volunteer", email: volEmail, password: pw });
  assert.equal(volSignup.status, 200);
  const volId = new ObjectId(volSignup.json.user.id);
  userIds.push(volId);
  await db.collection("user").updateOne({ _id: volId }, { $set: { role: "volunteer", status: "active" } });

  const admin = await authFor(adminEmail);
  const donor = await authFor(donorEmail);
  const volunteer = await authFor(volEmail);

  // Profile GET/PATCH whitelist
  const me = await req("GET", "/api/v1/users/me", undefined, donor.h);
  assert.equal(me.status, 200);
  assert.equal(me.json.data.email, donorEmail);
  const patchEscalation = await req("PATCH", "/api/v1/users/me", {
    name: "Updated Donor", role: "admin", status: "blocked", email: "hack@example.com",
  }, donor.h);
  assert.equal(patchEscalation.status, 400);
  const patchMe = await req("PATCH", "/api/v1/users/me", {
    name: "Updated Donor", bloodGroup: "O+", district: "Dhaka", upazila: "Savar",
  }, donor.h);
  assert.equal(patchMe.status, 200, JSON.stringify(patchMe.json));
  assert.equal(patchMe.json.data.name, "Updated Donor");
  assert.equal(patchMe.json.data.role, "donor");
  assert.equal(patchMe.json.data.status, "active");
  assert.equal(patchMe.json.data.email, donorEmail);
  console.log("1. /users/me GET + PATCH whitelist (email/role/status protected)");

  // Donation request create (donor), volunteer forbidden, admin all privileges
  const payload = {
    recipientName: "Test Recipient", recipientDistrict: "Dhaka", recipientUpazila: "Savar",
    hospitalName: "Dhaka Medical", fullAddress: "Mirpur Road", bloodGroup: "A+",
    donationDate: "2026-12-30", donationTime: "10:30", requestMessage: "Urgent need",
  };
  const created = await req("POST", "/api/v1/donation-requests", payload, donor.h);
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const rid = created.json.data.id;
  donationIds.push(new ObjectId(rid));
  assert.equal(created.json.data.status, "pending");
  const volCreate = await req("POST", "/api/v1/donation-requests", payload, volunteer.h);
  assert.equal(volCreate.status, 403);
  console.log("2. Donor creates pending request; volunteer cannot create donation request (403)");

  // Donor cannot edit another user's request; admin can
  const adminCreate = await req("POST", "/api/v1/donation-requests", payload, admin.h);
  assert.equal(adminCreate.status, 201);
  const adminRid = adminCreate.json.data.id;
  donationIds.push(new ObjectId(adminRid));
  const donorEditOther = await req("PATCH", `/api/v1/donation-requests/${adminRid}`, { recipientName: "Hack" }, donor.h);
  assert.equal(donorEditOther.status, 403);
  const adminEdit = await req("PATCH", `/api/v1/donation-requests/${rid}`, { recipientName: "Admin Edited" }, admin.h);
  assert.equal(adminEdit.status, 200);
  console.log("3. Ownership checks + admin edit privileges");

  // Donate → inprogress → status only; volunteer status update allowed
  const donated = await req("POST", `/api/v1/donation-requests/${adminRid}/donate`, undefined, donor.h);
  assert.equal(donated.status, 200);
  assert.equal(donated.json.data.status, "inprogress");
  assert.equal(donated.json.data.donorName, "Updated Donor");
  const volStatus = await req("PATCH", `/api/v1/donation-requests/${adminRid}/status`, { status: "done" }, volunteer.h);
  assert.equal(volStatus.status, 200);
  assert.equal(volStatus.json.data.status, "done");
  const volDelete = await req("DELETE", `/api/v1/donation-requests/${rid}`, undefined, volunteer.h);
  assert.equal(volDelete.status, 403);
  console.log("4. Donate → inprogress; volunteer status update allowed, delete forbidden (403)");

  // Funding + dashboard overview
  const baselineTotal = (await db.collection("funding").aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }]).toArray())[0]?.total ?? 0;
  const fund = await req("POST", "/api/v1/funding", { amount: 250.5 }, donor.h);
  assert.equal(fund.status, 201, JSON.stringify(fund.json));
  fundingIds.push(new ObjectId(fund.json.data.id));
  const listFund = await req("GET", "/api/v1/funding", undefined, volunteer.h);
  assert.equal(listFund.status, 200);
  assert.ok(listFund.json.data.some(f => f.amount === 250.5 && f.contributorName === "Updated Donor"));
  const ovAdmin = await req("GET", "/api/v1/dashboard/overview", undefined, admin.h);
  assert.equal(ovAdmin.status, 200);
  assert.equal(ovAdmin.json.data.totalFunding, baselineTotal + 250.5);
  assert.equal(ovAdmin.json.data.totalDonationRequests, 2);
  assert.ok(ovAdmin.json.data.totalDonors >= 1);
  const ovDonor = await req("GET", "/api/v1/dashboard/overview", undefined, donor.h);
  assert.equal(ovDonor.status, 200);
  assert.equal(ovDonor.json.data.totalDonationRequests, 1);
  assert.equal(ovDonor.json.data.recentRequests.length, 1);
  console.log("5. Funding record + role-aware dashboard overview statistics");

  // Admin user management: list, block/unblock, role promotion
  const users = await req("GET", "/api/v1/users", undefined, admin.h);
  assert.equal(users.status, 200);
  assert.ok(users.json.data.length >= 3);
  const donorsForPromotion = await post("/api/auth/sign-up/email", { name: "Promote Me", email: email("promote"), password: pw });
  const promoteId = new ObjectId(donorsForPromotion.json.user.id);
  userIds.push(promoteId);
  const blocked = await req("PATCH", `/api/v1/users/${promoteId}/status`, { status: "blocked" }, admin.h);
  assert.equal(blocked.status, 200);
  assert.equal(blocked.json.data.status, "blocked");
  const blockedCreate = await req("POST", "/api/v1/donation-requests", payload, await authFor(donorsForPromotion.json.user.email).then(a => a.h));
  assert.equal(blockedCreate.status, 403);
  const unblocked = await req("PATCH", `/api/v1/users/${promoteId}/status`, { status: "active" }, admin.h);
  assert.equal(unblocked.status, 200);
  const volunteerRole = await req("PATCH", `/api/v1/users/${promoteId}/role`, { role: "volunteer" }, admin.h);
  assert.equal(volunteerRole.status, 200);
  assert.equal(volunteerRole.json.data.role, "volunteer");
  const adminRole = await req("PATCH", `/api/v1/users/${promoteId}/role`, { role: "admin" }, admin.h);
  assert.equal(adminRole.status, 200);
  assert.equal(adminRole.json.data.role, "admin");
  const donorUsers = await req("GET", "/api/v1/users", undefined, donor.h);
  assert.equal(donorUsers.status, 403);
  console.log("6. Admin user list, block/unblock, Donor→Volunteer→Admin; donors forbidden (403)");

  console.log("ALL DASHBOARD BACKEND CHECKS PASSED");
} finally {
  if (donationIds.length) await db.collection("donationrequests").deleteMany({ _id: { $in: donationIds } });
  if (fundingIds.length) await db.collection("funding").deleteMany({ _id: { $in: fundingIds } });
  if (userIds.length) {
    await db.collection("session").deleteMany({ userId: { $in: userIds } });
    await db.collection("account").deleteMany({ userId: { $in: userIds } });
    await db.collection("donors").deleteMany({ userId: { $in: userIds } });
    await db.collection("user").deleteMany({ _id: { $in: userIds } });
  }
  console.log("Temporary verification records removed");
  await client.close();
}
