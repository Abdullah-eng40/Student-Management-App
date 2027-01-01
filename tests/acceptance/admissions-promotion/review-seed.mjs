import { advance, postBoundary } from "./review-fixtures.ts";
import { campuses } from "./fixtures.ts";

export async function seedReviewFixtures(db) {
  const { schoolId, campusId } = campuses.a2;
  await db.query(`insert into school_admin.academic_years (id,school_id,campus_id,name,starts_on,ends_on)
    values ($1,$3,$4,'Synthetic advance source',(now() at time zone 'Asia/Karachi')::date-60,(now() at time zone 'Asia/Karachi')::date+30),
           ($2,$3,$4,'Synthetic advance target',(now() at time zone 'Asia/Karachi')::date+31,(now() at time zone 'Asia/Karachi')::date+395)`,
    [advance.sourceYear,advance.targetYear,schoolId,campusId]);
  await db.query(`insert into school_admin.classes (id,school_id,campus_id,year_id,name)
    values ($1,$5,$6,$3,'Synthetic source'),($2,$5,$6,$4,'Synthetic target')`,
    [advance.sourceClass,advance.targetClass,advance.sourceYear,advance.targetYear,schoolId,campusId]);
  await db.query(`insert into school_admin.students (id,school_id,campus_id,admission_no,name)
    select case n when 1 then $3::uuid when 2 then $4::uuid else gen_random_uuid() end,
      $1,$2,'TEST-ADVANCE-'||n,'Synthetic advance '||n from generate_series(1,$5::integer) n`,
    [schoolId,campusId,advance.student,advance.graduateStudent,advance.count]);
  await db.query(`insert into school_admin.enrollments(id,school_id,campus_id,student_id,year_id,class_id,effective_from)
    select case id when $5::uuid then $7::uuid when $6::uuid then $8::uuid else gen_random_uuid() end,
      $1,$2,id,$3,$4,(now() at time zone 'Asia/Karachi')::date-60
      from school_admin.students where school_id=$1 and campus_id=$2 and admission_no like 'TEST-ADVANCE-%'`,
    [schoolId,campusId,advance.sourceYear,advance.sourceClass,advance.student,advance.graduateStudent,advance.enrollment,advance.graduateEnrollment]);
  await db.query(`insert into school_admin.applications (school_id,campus_id,name,status,year_id,class_id)
    select $1,$2,'Synthetic paging '||lpad(n::text,3,'0'),'enquiry',$3,$4 from generate_series(1,101) n`,
    [schoolId,campusId,advance.sourceYear,advance.sourceClass]);
  await db.query(`insert into school_admin.academic_years (id,school_id,campus_id,name,starts_on,ends_on)
    values ($1,$2,$3,'Synthetic previous year',(now() at time zone 'Asia/Karachi')::date-365,(now() at time zone 'Asia/Karachi')::date-61)`,
    [postBoundary.sourceYear,schoolId,campusId]);
  await db.query(`insert into school_admin.classes (id,school_id,campus_id,year_id,name) values ($1,$2,$3,$4,'Synthetic previous class')`,
    [postBoundary.sourceClass,schoolId,campusId,postBoundary.sourceYear]);
  await db.query(`insert into school_admin.students (id,school_id,campus_id,admission_no,name) values ($1,$2,$3,'TEST-POST-BOUNDARY','Synthetic post boundary')`,
    [postBoundary.student,schoolId,campusId]);
  await db.query(`insert into school_admin.enrollments (id,school_id,campus_id,student_id,year_id,class_id,effective_from)
    values ($1,$2,$3,$4,$5,$6,(now() at time zone 'Asia/Karachi')::date-365)`,
    [postBoundary.enrollment,schoolId,campusId,postBoundary.student,postBoundary.sourceYear,postBoundary.sourceClass]);

}