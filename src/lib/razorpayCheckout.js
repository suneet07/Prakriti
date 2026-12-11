// lib/razorpayCheckout.js
// -----------------------------------------------------------------------------
// Opens Razorpay's payment popup (checkout.js, loaded on demand from
// Razorpay's own domain) and resolves with the payment result:
//   { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Rejects with { dismissed: true } if the customer closes the popup.
// The server then verifies the signature: the browser result alone is never
// trusted as proof of payment.
// -----------------------------------------------------------------------------
let loading;
function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => { loading = undefined; reject(new Error('Could not load the payment window. Please check your connection.')); };
    document.body.appendChild(s);
  });
  return loading;
}

export async function payWithRazorpay(rp) {
  await loadScript();
  return new Promise((resolve, reject) => {
    const popup = new window.Razorpay({
      key: rp.keyId,
      order_id: rp.orderId,
      amount: rp.amount,
      currency: rp.currency,
      name: rp.name,
      description: rp.description,
      prefill: rp.prefill,
      theme: { color: '#1f3d2c' }, // brand forest green
      handler: resolve,
      modal: { ondismiss: () => reject(Object.assign(new Error('Payment window closed.'), { dismissed: true })) },
    });
    popup.on('payment.failed', (r) => reject(new Error(r?.error?.description || 'Payment failed.')));
    popup.open();
  });
}
