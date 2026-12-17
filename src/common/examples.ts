export const userExample = {
  id: 1,
  name: "Pius",
  email: "pius@example.com",
  role: "SELLER",
  createdAt: "2026-12-17T08:00:00.000Z",
  updatedAt: "2026-12-17T08:00:00.000Z",
};
export const sellerExample = {
  id: 1,
  businessName: "Pius Phones",
  description: "We sell smartphones and accessories.",
  phone: "0780000000",
  location: "Kigali",
  verificationStatus: "VERIFIED",
  verifiedAt: "2026-12-17T08:00:00.000Z",
  createdAt: "2026-12-17T08:00:00.000Z",
  updatedAt: "2026-12-17T08:00:00.000Z",
  socialAccounts: [],
};
export const socialExample = {
  id: 1,
  sellerId: 1,
  platform: "INSTAGRAM",
  username: "pius_phones_rw",
  profileUrl: "https://www.instagram.com/pius_phones_rw/",
  createdAt: "2026-12-17T08:00:00.000Z",
  updatedAt: "2026-12-17T08:00:00.000Z",
};
export const transactionExample = {
  id: 1,
  buyerId: 2,
  sellerId: 1,
  productName: "Samsung Galaxy A54",
  description: "128GB smartphone in good condition",
  amount: "180000.00",
  currency: "RWF",
  deliveryLocation: "Kigali",
  deliveryDate: new Date(Date.now() + 7 * 86400000).toISOString(),
  paymentReference: null,
  status: "PENDING",
  createdAt: "2026-12-17T08:00:00.000Z",
  updatedAt: "2026-12-17T08:00:00.000Z",
};
export const complaintExample = {
  id: 1,
  transactionId: 1,
  category: "PAYMENT_ISSUE",
  description: "The agreed payment reference is disputed.",
  evidenceReference: "DEMO-MOMO-123456",
  status: "PENDING",
  previousTransactionStatus: "PAYMENT_RECORDED",
  adminResponse: null,
  reviewedById: null,
  resolvedAt: null,
  createdAt: "2026-12-17T08:00:00.000Z",
  updatedAt: "2026-12-17T08:00:00.000Z",
};
export const pageExample = (record: Record<string, unknown>) => ({
  data: [record],
  meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
});
