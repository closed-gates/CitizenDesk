// CONTROLLER: public signup choices.
import { connection } from "next/server";
import { listDepartments } from "@/models/department-record";

export async function loadSignup() {
  await connection();
  return listDepartments();
}
