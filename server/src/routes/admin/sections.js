// server/src/routes/admin/sections.js
// -----------------------------------------------------------------------------
// Thin route definitions for CRUD-managed admin sections, wired to
// controllers/admin/sections.controller.js.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { crudRouter } from '../../lib/crud.js';
import { can } from '../../middleware/adminSession.js';
import { sectionConfigs, addQuotationNote, getMenuLocations } from '../../controllers/admin/sections.controller.js';

export const attributes = crudRouter(sectionConfigs.attributes);
export const coupons = crudRouter(sectionConfigs.coupons);
export const banners = crudRouter(sectionConfigs.banners);
export const menus = crudRouter(sectionConfigs.menus);
export const pages = crudRouter(sectionConfigs.pages);
export const blogPosts = crudRouter(sectionConfigs.blogPosts);
export const blogCategories = crudRouter(sectionConfigs.blogCategories);
export const partners = crudRouter(sectionConfigs.partners);
export const team = crudRouter(sectionConfigs.team);

const quotationRouter = crudRouter(sectionConfigs.quotations);
quotationRouter.post('/:id/notes', can('quotations.update'), addQuotationNote);
export const quotations = quotationRouter;

export const menuMeta = Router();
menuMeta.get('/', can('content.view'), getMenuLocations);
