import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

// The same table look as the Users page, for lists inside a Card.

export function Table({ head, children, empty }: { head: ReactNode; children: ReactNode; empty?: string | false }) {
  return (
    <div className="-mx-5 overflow-x-auto sm:-mx-6">
      {empty ? (
        <p className="px-6 py-10 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>{head}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">{children}</tbody>
        </table>
      )}
    </div>
  );
}

const edge = "first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6";

export const Th = ({ className = "", ...rest }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={`px-3 py-2.5 ${edge} ${className}`} {...rest} />
);

export const Td = ({ className = "", ...rest }: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={`px-3 py-3 ${edge} ${className}`} {...rest} />
);

/** Right-aligned cell for row actions. */
export const Actions = ({ children }: { children: ReactNode }) => (
  <Td className="whitespace-nowrap text-right">{children}</Td>
);

export const ActionsHead = () => (
  <Th>
    <span className="sr-only">Actions</span>
  </Th>
);
