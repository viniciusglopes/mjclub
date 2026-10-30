/** Identidades fixas da stack local. Senha pública: nunca use fora dela. */
export const PASSWORD = "stack-local-123";

export const USERS = {
  donoA: { id: "aaaaaaaa-0000-4000-8000-000000000001", email: "dono@mj.local", name: "Marcos Dono", role: "owner", tenant: "A" },
  gerenteA: { id: "aaaaaaaa-0000-4000-8000-000000000002", email: "recepcao@mj.local", name: "Rita Recepção", role: "manager", tenant: "A" },
  barbeiroA: { id: "aaaaaaaa-0000-4000-8000-000000000003", email: "barbeiro@mj.local", name: "Mikael Barbeiro", role: "barber", tenant: "A" },
  barbeiro2A: { id: "aaaaaaaa-0000-4000-8000-000000000004", email: "barbeiro2@mj.local", name: "Rafa Barbeiro", role: "barber", tenant: "A" },
  donoB: { id: "bbbbbbbb-0000-4000-8000-000000000001", email: "dono@navalha.local", name: "Dono Navalha", role: "owner", tenant: "B" },
} as const;

export const A = {
  tenant: "a0000000-0000-4000-8000-000000000001",
  slug: "mjbarbearia",
  staff1: "b0000000-0000-4000-8000-000000000001",
  staff2: "b0000000-0000-4000-8000-000000000002",
  /** "Corte masculino" do seed das migrations. */
  service: "c0000000-0000-4000-8000-000000000001",
  product: "dddddddd-0000-4000-8000-00000000000a",
  phone: "11988881234",
  cpf: "52998224725",
};

export const B = {
  tenant: "bbbb0000-0000-4000-8000-000000000001",
  slug: "navalha-de-ouro",
  staff: "bbbb0000-0000-4000-8000-000000000002",
  service: "bbbb0000-0000-4000-8000-000000000003",
  plan: "bbbb0000-0000-4000-8000-000000000004",
  product: "bbbb0000-0000-4000-8000-000000000005",
};
