import "dotenv/config";
import { prisma } from "./lib/prisma.js";

// Makes an existing account an admin.
// Run it in the terminal: npm run make-admin -- you@example.com
async function main() {
  const email = process.argv[2];

  if (!email) {
    console.error("Write the email: npm run make-admin -- you@example.com");
    process.exitCode = 1;
    return;
  }

  const customer = await prisma.customer.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!customer) {
    console.error("No account with this email. Register on the website first.");
    process.exitCode = 1;
    return;
  }

  await prisma.customer.update({
    where: { id: customer.id },
    data: { role: "admin" },
  });

  console.log(customer.name + " is now an admin.");
}

main()
  .catch((error) => {
    console.error("MAKE ADMIN ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
