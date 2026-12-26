"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const db_1 = require("../db");
const queryHelper_1 = require("./queryHelper");
class Ride {
    id;
    passenger_ref;
    driver_ref;
    users;
    status;
    ride_type;
    payment_method;
    final_fare;
    proposed_fare;
    negotiation_status;
    distanceKm;
    pickup;
    dropoff;
    pickup_address;
    dropoff_address;
    time;
    requested_at;
    accepted_at;
    started_at;
    completed_at;
    cancelled_at;
    rating;
    constructor(data = {}) {
        this.id = data.id;
        this.passenger_ref = data.passenger_ref;
        this.driver_ref = data.driver_ref;
        this.users = data.users;
        this.status = data.status || 'Pending';
        this.ride_type = data.ride_type || 'standard';
        this.payment_method = data.payment_method || 'cash';
        this.final_fare = data.final_fare ?? 0;
        this.proposed_fare = data.proposed_fare ?? null;
        this.negotiation_status = data.negotiation_status ?? null;
        this.distanceKm = data.distanceKm ?? 0;
        this.pickup = data.pickup;
        this.dropoff = data.dropoff;
        this.pickup_address = data.pickup_address || '';
        this.dropoff_address = data.dropoff_address || '';
        this.time = data.time || '';
        this.requested_at = data.requested_at ? new Date(data.requested_at) : undefined;
        this.accepted_at = data.accepted_at ? new Date(data.accepted_at) : undefined;
        this.started_at = data.started_at ? new Date(data.started_at) : undefined;
        this.completed_at = data.completed_at ? new Date(data.completed_at) : undefined;
        this.cancelled_at = data.cancelled_at ? new Date(data.cancelled_at) : undefined;
        this.rating = data.rating;
    }
    toDbRow() {
        const id = this.id || crypto_1.default.randomUUID();
        const pickupCoords = this.pickup?.coordinates || [0, 0];
        const dropoffCoords = this.dropoff?.coordinates || [0, 0];
        return {
            id,
            passenger_ref: this.passenger_ref || null,
            driver_ref: this.driver_ref || null,
            users: this.users || null,
            status: this.status || 'Pending',
            ride_type: this.ride_type || 'standard',
            payment_method: this.payment_method || 'cash',
            final_fare: this.final_fare ?? 0,
            proposed_fare: this.proposed_fare ?? null,
            negotiation_status: this.negotiation_status ?? null,
            distanceKm: this.distanceKm ?? 0,
            pickup_lat: pickupCoords[1] ?? 0,
            pickup_lng: pickupCoords[0] ?? 0,
            dropoff_lat: dropoffCoords[1] ?? 0,
            dropoff_lng: dropoffCoords[0] ?? 0,
            pickup_address: this.pickup_address || '',
            dropoff_address: this.dropoff_address || '',
            time: this.time || '',
            requested_at: this.requested_at || new Date(),
            accepted_at: this.accepted_at || null,
            started_at: this.started_at || null,
            completed_at: this.completed_at || null,
            cancelled_at: this.cancelled_at || null,
            rating: this.rating ?? null,
        };
    }
    static fromRow(row) {
        return new Ride({
            id: row.id,
            passenger_ref: row.passenger_ref,
            driver_ref: row.driver_ref,
            users: row.users,
            status: row.status,
            ride_type: row.ride_type,
            payment_method: row.payment_method,
            final_fare: Number(row.final_fare),
            proposed_fare: row.proposed_fare === null || row.proposed_fare === undefined ? null : Number(row.proposed_fare),
            negotiation_status: row.negotiation_status ?? null,
            distanceKm: Number(row.distanceKm),
            pickup: {
                type: 'Point',
                coordinates: [Number(row.pickup_lng), Number(row.pickup_lat)],
                lat: Number(row.pickup_lat),
                lng: Number(row.pickup_lng),
            },
            dropoff: {
                type: 'Point',
                coordinates: [Number(row.dropoff_lng), Number(row.dropoff_lat)],
                lat: Number(row.dropoff_lat),
                lng: Number(row.dropoff_lng),
            },
            pickup_address: row.pickup_address ?? '',
            dropoff_address: row.dropoff_address ?? '',
            time: row.time,
            requested_at: row.requested_at,
            accepted_at: row.accepted_at,
            started_at: row.started_at,
            completed_at: row.completed_at,
            cancelled_at: row.cancelled_at,
            rating: row.rating,
        });
    }
    static async find(condition = {}) {
        const { clause, values } = (0, queryHelper_1.buildWhere)(condition);
        const result = await (0, db_1.query)(`SELECT * FROM rides WHERE ${clause}`, values);
        return result.rows.map(Ride.fromRow);
    }
    static async findOne(condition = {}) {
        const { clause, values } = (0, queryHelper_1.buildWhere)(condition);
        const result = await (0, db_1.query)(`SELECT * FROM rides WHERE ${clause} LIMIT 1`, values);
        if (!result.rowCount)
            return null;
        return Ride.fromRow(result.rows[0]);
    }
    static async findById(id) {
        if (!id)
            return null;
        const result = await (0, db_1.query)('SELECT * FROM rides WHERE id = $1 LIMIT 1', [id]);
        if (!result.rowCount)
            return null;
        return Ride.fromRow(result.rows[0]);
    }
    static async findByIdAndUpdate(id, updates, options = { new: false }) {
        const { set, values } = (0, queryHelper_1.buildUpdateSet)(updates);
        if (!set)
            return null;
        values.push(id);
        await (0, db_1.query)(`UPDATE rides SET ${set} WHERE id = $${values.length}`, values);
        return Ride.findById(id);
    }
    // Atomically transitions searching -> accepted, guarded by the WHERE
    // status='searching' clause so two drivers racing to accept (or a driver
    // accepting while a negotiated offer is also being accepted) can only
    // ever have one of them actually win.
    static async acceptIfSearching(id, driverRef, finalFare) {
        const result = await (0, db_1.query)(`UPDATE rides SET driver_ref = $1, status = 'accepted', accepted_at = $2, final_fare = $3 WHERE id = $4 AND status = 'searching'`, [driverRef, new Date(), finalFare, id]);
        return (result.rowCount ?? 0) > 0;
    }
    static async deleteMany(condition = {}) {
        const { clause, values } = (0, queryHelper_1.buildWhere)(condition);
        await (0, db_1.query)(`DELETE FROM rides WHERE ${clause}`, values);
    }
    static async deleteOne(condition = {}) {
        const { clause, values } = (0, queryHelper_1.buildWhere)(condition);
        await (0, db_1.query)(`DELETE FROM rides WHERE ${clause}`, values);
    }
    async save() {
        const row = this.toDbRow();
        const columns = Object.keys(row);
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
        const values = Object.values(row);
        await (0, db_1.query)(`INSERT INTO rides (${columns.join(', ')}) VALUES (${placeholders})`, values);
        const saved = await Ride.findById(row.id);
        Object.assign(this, saved);
        return saved;
    }
}
exports.default = Ride;
