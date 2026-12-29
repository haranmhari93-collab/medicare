export const round2 = (n) => Math.round(n * 100) / 100;

export const money = (amount) =>
  `₹${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Discount mudhal-la, appuram GST (discounted amount mela)
export const calculateBill = (items, discountPercent) => {
  const lines = items.map((item) => {
    const amount = round2(item.unitPrice * item.qty);
    const discount = round2((amount * discountPercent) / 100);
    const taxable = round2(amount - discount);
    const gst = round2((taxable * item.gstRate) / 100);
    return { ...item, amount, discount, taxable, gst };
  });

  const sumOf = (key) => round2(lines.reduce((total, line) => total + line[key], 0));
  const subtotal = sumOf("amount");
  const discount = sumOf("discount");
  const gstTotal = sumOf("gst");

  return {
    items: lines,
    subtotal,
    discount,
    gstTotal,
    total: round2(subtotal - discount + gstTotal),
  };
};

// Pazhaya bills (items illaadhavai) pudhu format-ku maathum
export const normalizeBill = (bill) => {
  if (Array.isArray(bill.items)) return bill;

  const items = [
    { category: "Consultation", name: "Consultation", unitPrice: Number(bill.consultation) || 0, qty: 1, gstRate: 0 },
    { category: "Medicine", name: "Medicines", unitPrice: Number(bill.medicine) || 0, qty: 1, gstRate: 0 },
    { category: "Other", name: "Additional services", unitPrice: Number(bill.additional) || 0, qty: 1, gstRate: 0 },
  ].filter((item) => item.unitPrice > 0);

  return { ...bill, ...calculateBill(items, Number(bill.discountPercent) || 0) };
};

// { 5: 18, 18: 540 }
export const gstByRate = (items) =>
  items.reduce((result, item) => {
    if (item.gstRate > 0) {
      result[item.gstRate] = round2((result[item.gstRate] ?? 0) + item.gst);
    }
    return result;
  }, {});

// [["Subtotal", 4210], ["GST 5%", 18], ..., ["Total", 4768]]
export const summaryLines = (bill) => {
  const lines = [["Subtotal", bill.subtotal]];
  if (bill.discount > 0) lines.push([`Discount (${bill.discountPercent}%)`, -bill.discount]);
  Object.entries(gstByRate(bill.items)).forEach(([rate, amount]) =>
    lines.push([`GST ${rate}%`, amount])
  );
  lines.push(["Total", bill.total]);
  return lines;
};

// Excel-ku rendu sheets: Bills, Bill items
export const buildBillSheets = (list, patientName, doctorName) => {
  const bills = list.map(normalizeBill);

  return [
    {
      name: "Bills",
      rows: [
        ["Bill ID", "Date", "Patient", "Doctor", "Notes", "Subtotal", "Discount", "GST", "Total", "Payment"],
        ...bills.map((b) => [
          b.id, b.date, patientName(b.patientId), doctorName(b.doctorId),
          b.treatment ?? "", b.subtotal, b.discount, b.gstTotal, b.total, b.paymentStatus,
        ]),
      ],
    },
    {
      name: "Bill items",
      rows: [
        ["Bill ID", "Date", "Patient", "Category", "Item", "Qty", "Rate", "Amount", "Discount", "GST %", "GST", "Line total"],
        ...bills.flatMap((b) =>
          b.items.map((i) => [
            b.id, b.date, patientName(b.patientId), i.category, i.name, i.qty,
            i.unitPrice, i.amount, i.discount, i.gstRate, i.gst, round2(i.taxable + i.gst),
          ])
        ),
      ],
    },
  ];
};