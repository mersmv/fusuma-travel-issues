import emails from "../emails.json" with { type: "json" };

type Correo = {
  id: string;
  received_at: string;
  from_name: string;
  from_email: string;
  subject: string;
  body: string;
};

const correos: Correo[] = emails;
const primero = correos[0];

if (primero) {
  console.log(primero.subject);
  console.log(primero.body);
}

console.log("\nAsuntos de todos los correos");
for (const correo of correos) {
  console.log(correo.id, correo.subject);
}

console.log("\nTotal de correos:", correos.length);
