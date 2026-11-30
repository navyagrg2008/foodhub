// ========== STATE ==========
let cart = JSON.parse(localStorage.getItem("foodhub_cart")) || [];
let orders = JSON.parse(localStorage.getItem("foodhub_orders")) || [];
let activeCategory = "all";
let searchQuery = "";

// ========== ELEMENTS ==========
const searchInput = document.getElementById("searchInput");
const tabButtons = document.querySelectorAll(".tabs__btn");
const menuView = document.getElementById("menuView");
const ordersView = document.getElementById("ordersView");
const ordersCount = document.getElementById("ordersCount");
const ordersList = document.getElementById("ordersList");

const filterButtons = document.querySelectorAll(".filters__btn");
const foodGrid = document.getElementById("foodGrid");
const cards = document.querySelectorAll(".card");
const emptyState = document.getElementById("emptyState");

const cartBtn = document.getElementById("cartBtn");
const cartCount = document.getElementById("cartCount");
const cartDrawer = document.getElementById("cartDrawer");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const closeCart = document.getElementById("closeCart");
const overlay = document.getElementById("overlay");
const placeOrderBtn = document.getElementById("placeOrder");

// ========== DISH PHOTOS FROM WIKIPEDIA ==========
// Each dish lists article titles to try, in order
const wikiTitles = {
  1: ["Paneer_tikka"],
  2: ["Samosa"],
  3: ["Pav_bhaji"],
  4: ["Paneer_butter_masala", "Paneer_makhani", "Shahi_paneer"],
  5: ["Dal_makhani"],
  6: ["Chole_bhature"],
  7: ["Vegetable_biryani", "Biryani"],
  8: ["Masala_dosa"],
  9: ["Gulab_jamun"],
  10: ["Rasmalai"],
  11: ["Lassi"],
  12: ["Masala_chai"],
};

const foodEmojis = {
  1: "🧀", 2: "🥟", 3: "🥬", 4: "🍛", 5: "🍲", 6: "🫓",
  7: "🍚", 8: "🥞", 9: "🍡", 10: "🍮", 11: "🥭", 12: "🍵",
};

async function getWikiImage(titles) {
  for (const title of titles) {
    try {
      const res = await fetch(
        "https://en.wikipedia.org/api/rest_v1/page/summary/" + title
      );
      if (!res.ok) continue;
      const data = await res.json();
      if (data.thumbnail && data.thumbnail.source && data.thumbnail.width >= 200) {
        return data.thumbnail.source;
      }
    } catch (err) {
      // try the next title
    }
  }
  return null;
}

function showFallback(card, img) {
  const box = document.createElement("div");
  box.className = "img-fallback";
  box.textContent = foodEmojis[card.dataset.id] || "🍽️";
  img.replaceWith(box);
}

document.querySelectorAll(".card").forEach(async (card) => {
  const img = card.querySelector(".card__img img");
  const src = await getWikiImage(wikiTitles[card.dataset.id] || []);

  if (src) {
    img.addEventListener("error", () => showFallback(card, img), { once: true });
    img.src = src;
  } else {
    showFallback(card, img);
  }
});

// ========== HELPERS ==========
function formatPrice(amount) {
  return "₹" + amount.toLocaleString("en-IN");
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function saveData() {
  localStorage.setItem("foodhub_cart", JSON.stringify(cart));
  localStorage.setItem("foodhub_orders", JSON.stringify(orders));
}

// ========== TABS (MENU / MY ORDERS) ==========
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("tabs__btn--active"));
    btn.classList.add("tabs__btn--active");

    const isMenu = btn.dataset.tab === "menu";
    menuView.classList.toggle("view--active", isMenu);
    ordersView.classList.toggle("view--active", !isMenu);
  });
});

// ========== SEARCH + CATEGORY FILTER ==========
function filterCards() {
  let visibleCount = 0;

  cards.forEach((card) => {
    const name = card.dataset.name.toLowerCase();
    const description = card.querySelector(".card__desc").textContent.toLowerCase();
    const category = card.dataset.category;

    const matchesSearch =
      name.includes(searchQuery) || description.includes(searchQuery);
    const matchesCategory =
      activeCategory === "all" || category === activeCategory;

    const show = matchesSearch && matchesCategory;
    card.hidden = !show;
    if (show) visibleCount++;
  });

  emptyState.hidden = visibleCount > 0;
}

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  filterCards();
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("filters__btn--active"));
    btn.classList.add("filters__btn--active");

    activeCategory = btn.dataset.category;
    filterCards();
  });
});

// ========== CART LOGIC ==========
function addToCart(card) {
  const id = card.dataset.id;
  const existing = cart.find((item) => item.id === id);

  if (existing) {
    existing.qty++;
  } else {
    cart.push({
      id: id,
      name: card.dataset.name,
      price: parseFloat(card.dataset.price),
      image: card.querySelector("img").getAttribute("src"),
      qty: 1,
    });
  }

  saveData();
  renderCart();
}

function changeQty(id, change) {
  const item = cart.find((i) => i.id === id);
  if (!item) return;

  item.qty += change;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.id !== id);
  }

  saveData();
  renderCart();
}

function renderCart() {
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  // Floating button badge
  cartCount.textContent = totalItems;
  cartCount.hidden = totalItems === 0;

  // Total
  cartTotal.textContent = formatPrice(totalPrice);

  // Items list
  if (cart.length === 0) {
    cartItems.innerHTML = '<p class="empty">Your cart is empty.</p>';
    return;
  }

  cartItems.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <img src="${item.image}" alt="${escapeHTML(item.name)}" />
        <div class="cart-item__info">
          <p class="cart-item__name">${escapeHTML(item.name)}</p>
          <p class="cart-item__price">${formatPrice(item.price * item.qty)}</p>
        </div>
        <div class="qty">
          <button data-action="minus" data-id="${item.id}">-</button>
          <span>${item.qty}</span>
          <button data-action="plus" data-id="${item.id}">+</button>
        </div>
      </div>`
    )
    .join("");
}

// "Add to Cart" buttons (event delegation on the grid)
foodGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".btn--add");
  if (!btn) return;

  const card = btn.closest(".card");
  addToCart(card);

  // Small feedback on the button
  const original = btn.innerHTML;
  btn.innerHTML = '<i class="fa-solid fa-check"></i> Added!';
  setTimeout(() => (btn.innerHTML = original), 800);
});

// + / - buttons inside the cart
cartItems.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;

  const change = btn.dataset.action === "plus" ? 1 : -1;
  changeQty(btn.dataset.id, change);
});

// ========== CART DRAWER OPEN / CLOSE ==========
function openCart() {
  cartDrawer.classList.add("drawer--open");
  cartDrawer.setAttribute("aria-hidden", "false");
  overlay.hidden = false;
}

function closeCartDrawer() {
  cartDrawer.classList.remove("drawer--open");
  cartDrawer.setAttribute("aria-hidden", "true");
  overlay.hidden = true;
}

cartBtn.addEventListener("click", openCart);
closeCart.addEventListener("click", closeCartDrawer);
overlay.addEventListener("click", closeCartDrawer);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeCartDrawer();
});

// ========== PLACE ORDER ==========
placeOrderBtn.addEventListener("click", () => {
  if (cart.length === 0) {
    alert("Your cart is empty. Add some dishes first!");
    return;
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  orders.unshift({
    id: Date.now().toString().slice(-6),
    items: cart.map((i) => `${i.qty}x ${i.name}`),
    total: total,
    time: new Date().toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
  });

  cart = [];
  saveData();
  renderCart();
  renderOrders();
  closeCartDrawer();

  // Jump to My Orders tab
  document.querySelector('[data-tab="orders"]').click();
});

// ========== ORDERS VIEW ==========
function renderOrders() {
  ordersCount.textContent = orders.length;

  if (orders.length === 0) {
    ordersList.innerHTML =
      '<p class="empty">You haven\'t placed any orders yet.</p>';
    return;
  }

  ordersList.innerHTML = orders
    .map(
      (order) => `
      <div class="order">
        <div class="order__head">
          <span>Order #${order.id}</span>
          <span>${order.time}</span>
        </div>
        <p class="order__items">${escapeHTML(order.items.join(", "))}</p>
        <p class="order__total">Total: ${formatPrice(order.total)}</p>
      </div>`
    )
    .join("");
}

// ========== INIT ==========
renderCart();
renderOrders();
filterCards();