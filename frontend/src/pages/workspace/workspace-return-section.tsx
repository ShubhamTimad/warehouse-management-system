import type { WarehouseDocumentPublic } from "../../types/api";
import { StatusBadge } from "./workspace-shared";

interface WorkspaceReturnSectionProps {
  activePage: "return-reservation" | "return-order" | "supplier-return";
  returnOrders: WarehouseDocumentPublic[];
  returnReservations: WarehouseDocumentPublic[];
  supplierReturns: WarehouseDocumentPublic[];
}

export function WorkspaceReturnSection({
  activePage,
  returnOrders,
  returnReservations,
  supplierReturns,
}: WorkspaceReturnSectionProps) {
  return (
    <div className="desktop-stack">
      <article className="desktop-panel">
        <div className="panel-head">
          <div>
            <h3>Return Process</h3>
            <p className="muted-copy">Return posting APIs are available, but this desktop view still presents them as inquiry boards.</p>
          </div>
          <span className="table-caption">Read-Only Return Visibility</span>
        </div>
        <div className="inline-note">
          Order returns, reservation returns, and supplier-return dispatch are now supported in the backend. The web
          workspace has not yet added interactive create and confirm forms for these flows.
        </div>
      </article>

      <div className="desktop-stack">
        {activePage === "return-reservation" ? (
          <article className="desktop-panel">
            <div className="panel-head">
              <h3>Return Against Reservation</h3>
              <span className="table-caption">{returnReservations.length} documents</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {returnReservations.map((document) => (
                    <tr key={document.id}>
                      <td>{document.document_no}</td>
                      <td>
                        <StatusBadge status={document.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ) : null}

        {activePage === "return-order" ? (
          <article className="desktop-panel">
            <div className="panel-head">
              <h3>Return Against Order</h3>
              <span className="table-caption">{returnOrders.length} documents</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {returnOrders.map((document) => (
                    <tr key={document.id}>
                      <td>{document.document_no}</td>
                      <td>
                        <StatusBadge status={document.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ) : null}

        {activePage === "supplier-return" ? (
          <article className="desktop-panel">
            <div className="panel-head">
              <h3>Supplier Return</h3>
              <span className="table-caption">{supplierReturns.length} documents</span>
            </div>
            <div className="data-table compact-table">
              <table>
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {supplierReturns.map((document) => (
                    <tr key={document.id}>
                      <td>{document.document_no}</td>
                      <td>
                        <StatusBadge status={document.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ) : null}
      </div>
    </div>
  );
}
