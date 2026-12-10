"use client";

import { useActionState, useEffect } from "react";
import { ArrowRight, GraduationCap, Save, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";

import {
  createStudentAction,
  updateStudentAction,
  type StudentActionState,
} from "@/actions/admin/students";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input, Select } from "@/components/ui/field";
import { COURSES, DEPARTMENTS, SEMESTERS } from "@/lib/constants";

const initialState: StudentActionState = {};

export type StudentFormStudent = {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  phone: string | null;
  course: string | null;
  semester: string | null;
  department: string | null;
  eligibility: string;
  active: boolean;
};

export function StudentForm({
  mode,
  student,
}: {
  mode: "create" | "update";
  student?: StudentFormStudent;
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createStudentAction : updateStudentAction,
    initialState
  );

  useEffect(() => {
    if (state.ok) toast.success("Student saved", { description: state.message });
    else if (state.error) toast.error("Could not save student", { description: state.error });
  }, [state]);

  return (
    <form action={formAction} className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
      {student && <input type="hidden" name="id" value={student.id} />}

      <div className="space-y-4">
        <section className="rounded-[14px] border border-ink/8 bg-white">
          <SectionHeader
            icon={UserRound}
            title="Student identity"
            description="Official name, college ID and contact email."
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field
              label="Student ID"
              htmlFor="studentId"
              hint="Stored uppercase"
              error={state.fieldErrors?.studentId}
            >
              <Input
                id="studentId"
                name="studentId"
                defaultValue={student?.studentId}
                placeholder="2024CS012"
                required
                className="font-mono uppercase"
              />
            </Field>
            <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName}>
              <Input
                id="fullName"
                name="fullName"
                defaultValue={student?.fullName}
                placeholder="Aarav Sharma"
                required
              />
            </Field>
            <Field label="College email" htmlFor="email" error={state.fieldErrors?.email}>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={student?.email}
                placeholder="aarav@astra.edu"
                required
              />
            </Field>
            <Field label="Phone" htmlFor="phone" hint="Optional">
              <Input
                id="phone"
                name="phone"
                defaultValue={student?.phone ?? ""}
                placeholder="+91 98765 43210"
              />
            </Field>
          </div>
        </section>

        <section className="rounded-[14px] border border-ink/8 bg-white">
          <SectionHeader
            icon={GraduationCap}
            title="Academic record"
            description="Used for participation reports and eligibility checks."
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Department" htmlFor="department">
              <Input
                id="department"
                name="department"
                list="department-options"
                defaultValue={student?.department ?? ""}
                placeholder="Computer Science"
              />
              <datalist id="department-options">
                {DEPARTMENTS.map((department) => (
                  <option key={department} value={department} />
                ))}
              </datalist>
            </Field>
            <Field label="Course" htmlFor="course">
              <Input
                id="course"
                name="course"
                list="course-options"
                defaultValue={student?.course ?? ""}
                placeholder="B.Tech CSE"
              />
              <datalist id="course-options">
                {COURSES.map((course) => (
                  <option key={course} value={course} />
                ))}
              </datalist>
            </Field>
            <Field label="Semester" htmlFor="semester">
              <Select id="semester" name="semester" defaultValue={student?.semester ?? ""}>
                <option value="">Not set</option>
                {SEMESTERS.map((semester) => (
                  <option key={semester} value={semester}>
                    Semester {semester}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <section className="rounded-[14px] border border-ink/8 bg-white">
          <SectionHeader
            icon={ShieldCheck}
            title="Competition eligibility"
            description="Ineligible and inactive students cannot enter new events."
          />
          <div className="space-y-4 p-5">
            <Field label="Eligibility status" htmlFor="eligibility">
              <Select
                id="eligibility"
                name="eligibility"
                defaultValue={student?.eligibility ?? "ELIGIBLE"}
              >
                <option value="ELIGIBLE">Eligible — can compete</option>
                <option value="PENDING">Pending — verification required</option>
                <option value="INELIGIBLE">Ineligible — blocked</option>
              </Select>
            </Field>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink/10 bg-paper px-3.5 py-3">
              <input
                type="checkbox"
                name="active"
                defaultChecked={student?.active ?? true}
                className="mt-0.5 size-4 rounded border-ink/20 accent-purple"
              />
              <span>
                <span className="block text-xs font-extrabold text-ink">
                  Active student record
                </span>
                <span className="mt-0.5 block text-[0.62rem] leading-relaxed text-muted">
                  Deactivating preserves history but blocks new registrations and
                  public listings.
                </span>
              </span>
            </label>

            {state.error && (
              <p
                role="alert"
                className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-red"
              >
                {state.error}
              </p>
            )}

            <SubmitButton className="w-full" pendingLabel="Saving student…">
              {mode === "create" ? (
                <>
                  Create student <ArrowRight className="size-4" />
                </>
              ) : (
                <>
                  <Save className="size-4" /> Save changes
                </>
              )}
            </SubmitButton>
            <p className="text-center text-[0.6rem] leading-relaxed text-muted">
              Every change is audit-logged with the staff account that made it.
            </p>
          </div>
        </section>
      </div>
    </form>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof UserRound;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 border-b border-ink/7 px-5 py-4">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-purple">
        <Icon className="size-4" />
      </span>
      <div>
        <h2 className="text-sm font-extrabold text-ink">{title}</h2>
        <p className="mt-0.5 text-[0.62rem] leading-relaxed text-muted">{description}</p>
      </div>
    </div>
  );
}
