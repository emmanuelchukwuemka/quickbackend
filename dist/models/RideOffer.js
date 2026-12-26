"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const db_1 = require("../db");
const queryHelper_1 = require("./queryHelper");
class RideOffer {
    id;
    ride_ref;
    driver_ref;
    type;
    amount;
    status;
    created_at;
    constructor(data = {}) {
        this.id = data.id;
        this.ride_ref = data.ride_ref || '';
        this.driver_ref = data.driver_ref || '';
        this.type = data.type || 'counter';
        this.amount = Number(data.amount ?? 0);
        this.status = data.status || 'pending';
        this.created_at = data.created_at;
    }
    toDbRow() {
        return {
            id: this.id || crypto_1.default.randomUUID(),
            ride_ref: this.ride_ref,
            driver_ref: this.driver_ref,
            type: this.type,
            amount: this.amount,
            status: this.status,
            created_at: this.created_at || new Date(),
        };
    }
    static fromRow(row) {
        return new RideOffer({
            id: row.id,
            ride_ref: row.ride_ref,
            driver_ref: row.driver_ref,
            type: row.type,
            amount: Number(row.amount),
            status: row.status,
            created_at: row.created_at,
        });
    }
    static async find(condition = {}) {
        const { clause, values } = (0, queryHelper_1.buildWhere)(condition);
        const result = await (0, db_1.query)(`SELECT * FROM ride_offers WHERE ${clause} ORDER BY created_at DESC`, values);
        return result.rows.map(RideOffer.fromRow);
    }
    static async findById(id) {
        if (!id)
            return null;
        const result = await (0, db_1.query)('SELECT * FROM ride_offers WHERE id = $1 LIMIT 1', [id]);
        if (!result.rowCount)
            return null;
        return RideOffer.fromRow(result.rows[0]);
    }
    async save() {
        const row = this.toDbRow();
        const columns = Object.keys(row);
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
        const values = Object.values(row);
        await (0, db_1.query)(`INSERT INTO ride_offers (${columns.join(', ')}) VALUES (${placeholders})`, values);
        const saved = await RideOffer.findById(row.id);
        Object.assign(this, saved);
        return saved;
    }
    // Atomically transitions pending -> accepted/rejected, guarded by the
    // WHERE status='pending' clause so a race between the passenger accepting
    // and another offer being accepted first can only ever apply once.
    static async markStatus(id, status) {
        const result = await (0, db_1.query)(`UPDATE ride_offers SET status = $1 WHERE id = $2 AND status = 'pending'`, [status, id]);
        return (result.rowCount ?? 0) > 0;
    }
    // Rejects every other still-pending offer on a ride once one is accepted,
    // so drivers who lost out stop showing "waiting for response".
    static async rejectOtherPending(rideRef, acceptedOfferId) {
        await (0, db_1.query)(`UPDATE ride_offers SET status = 'rejected' WHERE ride_ref = $1 AND id != $2 AND status = 'pending'`, [rideRef, acceptedOfferId]);
    }
}
exports.default = RideOffer;
