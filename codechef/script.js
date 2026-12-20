
const API_URL = "http://127.0.0.1:8000";
const addExpenseBtn = document.getElementById("addExpenseBtn");
const expenseForm = document.getElementById("expenseForm");
const paidBy = document.getElementById("paidBy");
const balanceList = document.getElementById("balanceList");

const tripDashboard = document.getElementById("tripDashboard");
const tripTitle = document.getElementById("tripTitle");
const memberList = document.getElementById("memberList");
const backBtn = document.getElementById("backBtn");

const sharedPeople = document.getElementById("sharedPeople");
const settlementList = document.getElementById("settlementList");

const createTripBtn = document.getElementById("createTripBtn");
const createTripForm = document.getElementById("createTripForm");
const addFriendBtn = document.getElementById("addFriendBtn");
const friendsList = document.getElementById("friendsList");
const tripForm = document.getElementById("tripForm");
const tripList = document.getElementById("tripList");

let currentTrip = null;

const expenseList = document.getElementById("expenseList");
const totalExpense = document.getElementById("totalExpense");
const saveExpenseBtn = document.getElementById("saveExpenseBtn");

let trips = [];


createTripBtn.addEventListener("click", function () {
  createTripForm.style.display = "block";
});


addFriendBtn.addEventListener("click", function () {
  let input = document.createElement("input");

  input.type = "text";
  input.className = "friend";
  input.placeholder = "Friend's name";
  input.required = true;

  friendsList.appendChild(input);
});


tripForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    let name = document.getElementById("tripName").value.trim();
    let yourName = document.getElementById("yourName").value.trim();

    let friends = document.querySelectorAll(".friend");
    let people = [yourName];

    friends.forEach(function (friend) {
        people.push(friend.value.trim());
    });

    if (new Set(people.map(name => name.toLowerCase())).size !== people.length) {
        alert("Please enter different names for everyone.");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/trips`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name: name,
                people: people
            })
        });

        if (!response.ok) {
            throw new Error("Trip creation failed");
        }

        alert("Trip created successfully!");

        tripForm.reset();

        friendsList.innerHTML =
            '<input type="text" class="friend" placeholder="Friend\'s name" required>';

        createTripForm.style.display = "none";

        await showTrips();

    } catch (error) {
        alert("Could not connect to backend.");
        console.log(error);
    }
});


async function showTrips() {
    try {
        const response = await fetch(`${API_URL}/trips`);
        trips = await response.json();

        tripList.innerHTML = "";

        if (trips.length === 0) {
            tripList.innerHTML = "<p>No trips created yet.</p>";
            return;
        }

        trips.forEach(function (trip) {
            let card = document.createElement("div");
            card.className = "trip-card";

            let heading = document.createElement("h3");
            heading.textContent = trip.name;

            let details = document.createElement("p");
            details.textContent = trip.people.join(", ");

            card.appendChild(heading);
            card.appendChild(details);

            card.style.cursor = "pointer";

            card.addEventListener("click", function () {
                openTrip(trip);
            });

            tripList.appendChild(card);
        });

    } catch (error) {
        console.log("Error loading trips:", error);
    }
}

showTrips();

async function openTrip(trip) {
  document.querySelector(".welcome").style.display = "none";
  document.querySelector(".trips").style.display = "none";

  tripDashboard.style.display = "block";

  tripTitle.textContent = trip.name;

  currentTrip = trip;
  const response = await fetch(`${API_URL}/trips/${trip.id}`);
currentTrip = await response.json();
trip = currentTrip;

  if (!currentTrip.expenses) {
    currentTrip.expenses = [];
  }

  memberList.innerHTML = "";
  paidBy.innerHTML = '<option value="">Select person</option>';
  sharedPeople.innerHTML = "";

  trip.people.forEach(function (person) {
    
    let member = document.createElement("div");
    member.className = "member";
    member.textContent = person;
    memberList.appendChild(member);

    
    let option = document.createElement("option");
    option.value = person;
    option.textContent = person;
    paidBy.appendChild(option);

    
    let label = document.createElement("label");

    let checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = person;
    checkbox.checked = true;

    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(person));

    sharedPeople.appendChild(label);
  });

  showExpenses();
}
addExpenseBtn.addEventListener("click", function () {
  expenseForm.style.display = "block";
});
backBtn.addEventListener("click", function () {
  tripDashboard.style.display = "none";

  document.querySelector(".welcome").style.display = "block";
  document.querySelector(".trips").style.display = "block";
});

saveExpenseBtn.addEventListener("click", async function () {

    let name = document.getElementById("expenseName").value.trim();
    let amount = Number(document.getElementById("expenseAmount").value);
    let person = paidBy.value;

    if (name === "" || amount <= 0 || person === "") {
        alert("Please fill all the details.");
        return;
    }

    let amountInPaise = Math.round(amount * 100);

    let selected = sharedPeople.querySelectorAll("input:checked");
    let people = [];

    selected.forEach(function (box) {
        people.push(box.value);
    });

    if (people.length === 0) {
        alert("Select at least one person.");
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/trips/${currentTrip.id}/expenses`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    amount: amountInPaise,
                    paidBy: person,
                    people: people
                })
            }
        );

        if (!response.ok) {
            throw new Error("Expense could not be saved");
        }

        alert("Expense added successfully!");

        document.getElementById("expenseName").value = "";
        document.getElementById("expenseAmount").value = "";

        expenseForm.style.display = "none";

        await openTrip(currentTrip);

    } catch (error) {
        alert("Error connecting to backend.");
        console.log(error);
    }
});

function showExpenses() {
  expenseList.innerHTML = "";

  let total = 0;

  if (currentTrip.expenses.length === 0) {
    expenseList.innerHTML = "<p>No expenses added yet.</p>";
  }

  currentTrip.expenses.forEach(function (expense) {
    total += expense.amount;

    let card = document.createElement("div");
    card.className = "expense-item";

    let heading = document.createElement("h3");
    heading.textContent = expense.name;

    let details = document.createElement("p");

    details.textContent =
      "₹" + (expense.amount / 100).toFixed(2) + " · Paid by " + expense.paidBy;

    let members = document.createElement("p");

    let people = expense.people || currentTrip.people;

    members.textContent = "Shared between: " + people.join(", ");

    card.appendChild(heading);
    card.appendChild(details);
    card.appendChild(members);

    expenseList.appendChild(card);
  });

  totalExpense.textContent = "₹" + (total / 100).toFixed(2);
  showBalances();
  showSettlements();
}

function showBalances() {
  balanceList.innerHTML = "";

  let paid = {};
  let share = {};

  currentTrip.people.forEach(function (person) {
    paid[person] = 0;
    share[person] = 0;
  });

  currentTrip.expenses.forEach(function (expense) {
    paid[expense.paidBy] += expense.amount;

    currentTrip.people.forEach(function (person) {
      share[person] += expense.shares[person] || 0;
    });
  });

  currentTrip.people.forEach(function (person) {
    let balance = paid[person] - share[person];

    let card = document.createElement("div");
    card.className = "balance-card";

    let heading = document.createElement("h3");
    heading.textContent = person;

    let paidText = document.createElement("p");
    paidText.textContent = "Total paid: ₹" + (paid[person] / 100).toFixed(2);

    let shareText = document.createElement("p");
    shareText.textContent =
      "Actual share: ₹" + (share[person] / 100).toFixed(2);

    let balanceText = document.createElement("p");

    if (balance > 0) {
      balanceText.textContent =
        "Should receive: ₹" + (balance / 100).toFixed(2);
    } else if (balance < 0) {
      balanceText.textContent =
        "Should pay: ₹" + (Math.abs(balance) / 100).toFixed(2);
    } else {
      balanceText.textContent = "All settled";
    }

    card.appendChild(heading);
    card.appendChild(paidText);
    card.appendChild(shareText);
    card.appendChild(balanceText);

    balanceList.appendChild(card);
  });

 
}
 function showSettlements() {
    console.log("Settlement function is running");
    settlementList.innerHTML = "";

    let paid = {};
    let share = {};

    currentTrip.people.forEach(function (person) {
      paid[person] = 0;
      share[person] = 0;
    });

    currentTrip.expenses.forEach(function (expense) {
      paid[expense.paidBy] += expense.amount;

      currentTrip.people.forEach(function (person) {
        share[person] += expense.shares[person] || 0;
      });
    });

    let debt = [];
    let receive = [];

    currentTrip.people.forEach(function (person) {
      let balance = paid[person] - share[person];

      if (balance < 0) {
        debt.push({ name: person, amount: -balance });
      } else if (balance > 0) {
        receive.push({ name: person, amount: balance });
      }
    });

    let i = 0;
    let j = 0;

    while (i < debt.length && j < receive.length) {
      let amount = Math.min(debt[i].amount, receive[j].amount);

      let card = document.createElement("div");
      card.className = "settlement-card";

      card.textContent =
        debt[i].name +
        " pays " +
        receive[j].name +
        " ₹" +
        (amount / 100).toFixed(2);

      settlementList.appendChild(card);

      debt[i].amount -= amount;
      receive[j].amount -= amount;

      if (debt[i].amount === 0) i++;
      if (receive[j].amount === 0) j++;
    }

    if (settlementList.children.length === 0) {
      settlementList.textContent = "Everyone is settled!";
    }
  }
