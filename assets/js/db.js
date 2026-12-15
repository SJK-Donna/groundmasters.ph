// Requests from the site are saved in Groundmasters' own Supabase project (supabase/groundmasters.sql).
// The publishable key is safe in the page: it can only do what the table's rules allow (add a request, never read).
const SUPABASE_URL = "https://cdkfczblbnigrqwflugu.supabase.co";
const SUPABASE_KEY = "sb_publishable_3Fj7u2QttDK5cxmBRkzfmg_nWignhc3";

window.gmDB = window.supabase && SUPABASE_KEY && location.protocol !== "file:" ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Saves one request; resolves { reference } or throws
window.saveRequest = async function (row) {
  if (!window.gmDB) throw new Error("Requests can't be sent from this page");
  const prefix = { Demo: "DM", "Government quotation": "GV", Inquiry: "IN" }[row.type] || "QT";
  const reference = `GM-${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
  // Sent by a signed-in Member: kept with their account (account.js, supabase/add-members.sql)
  const member = window.gmAccount && window.gmAccount.member;
  const { error } = await window.gmDB.from("gm_inquiries").insert({ ...row, reference, ...(member ? { member_id: member.id } : {}) });
  if (error) throw error;
  return { reference };
};
