const URL = "./data.json";
async function addProduct() {
  const promise = await fetch(URL);
  const data = await promise.json();
  let cards = document.querySelectorAll(".card");
  const hiddencart = document.querySelector(".cart-overlay");
  for (let i = 0; i < data.length; i++) {
    const card = cards[i];
    card.innerHTML = `
    <div style='text-align:start'>
          <img src="${data[i].img}" alt="" />
          <div
            class="card-content"
            style="
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              gap: 30px;
            "
          >
            <h3 style="font-size: 30px; margin-left:-20px;">${data[i].name}</h3>
            <div
              style="
                display: flex;
                flex-direction: row;
                justify-content: start;
                align-items: start;
                gap: 100px;
              "
            >
              <div
                style="
                  display: flex;
                  flex-direction: column;
                  justify-content: center;
                  align-items: start;
                  gap: 20px;
                "
              >
                <span><b>Portion:</b> ${data[i].portion}</span>
                <span><b>Taste:</b> ${data[i].taste}</span>
                <span><b>Spiciness:</b> ${data[i].spiciness}</span>
              </div>
              <div
                style="
                  display: flex;
                  flex-direction: column;
                  justify-content: center;
                  align-items: start;
                  gap: 20px;
                "
              >
                <span style="text-align: start"><b>Ingredients:</b> ${data[i].ingredients}</span>
                <span><b>Weight:</b> ${data[i].weight}</span>
              </div>
            </div>
          </div>
          <div class="card-price">
            <p>${data[i].price}</p>
            <p class="plus" style="font-size: 30px"><b>+</b></p>
          </div>
        </div>
    `;
    const plusBtn = cards[i].querySelector(".plus");

    plusBtn.addEventListener("click", function () {
      document.querySelector(".cart-overlay").classList.remove("hidden");
      hiddencart.classList.remove("hidden");
      let nameInCart = document.getElementById("cartItemName");
      let priceInCart = document.getElementById("cartItemPrice");
      nameInCart.textContent = data[i].name;
      priceInCart.textContent = data[i].price;
    });
  }
}
document.querySelector(".close-cart").addEventListener("click", function () {
  document.querySelector(".cart-overlay").classList.add("hidden");
});

addProduct();
