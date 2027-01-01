import { RelatedGrid } from "@/shared/components/resources/tools/ToolGuide";
import { findSlot, isOpen, schoolLessonPath } from "@/shared/lib/resources/school";

/** Cards for School lessons, by slug. A slug that is not open yet is left out. */
export function SchoolLinks({ title = "Learn it in the HVAC School", slugs }: { readonly title?: string; readonly slugs: readonly string[] }) {
  const links = slugs.flatMap((slug) => {
    const lesson = findSlot(slug);
    return lesson && isOpen(lesson) ? [{ href: schoolLessonPath(lesson.slug), title: lesson.title, text: lesson.learn }] : [];
  });
  return links.length ? <RelatedGrid title={title} links={links} /> : null;
}
