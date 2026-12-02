import { useEffect, useMemo, useState } from "react";
import { menuApi } from "../api.js";

const starterDishes = [
	{ name: "Paneer Tikka", price: 280, type: "Veg", station: "Tandoor", banjara: "Available", secunderabad: "Available", soldToday: 19, availabilityNotes: { banjara: "Paneer is low: 1.2 kg left" } },
	{ name: "Veg Spring Roll", price: 220, type: "Veg", station: "Main kitchen", banjara: "Available", secunderabad: "Available", soldToday: 12 },
	{ name: "Hara Bhara Kebab", price: 240, type: "Veg", station: "Tandoor", banjara: "Available", secunderabad: "Available", soldToday: 0 },
	{ name: "Chicken 65", price: 320, type: "Non-veg", station: "Main kitchen", banjara: "Available", secunderabad: "Available", soldToday: 4 },
	{ name: "Chicken Tikka", price: 340, type: "Non-veg", station: "Tandoor", banjara: "Available", secunderabad: "Available", soldToday: 14 },
	{ name: "Fish Amritsari", price: 360, type: "Non-veg", station: "Main kitchen", banjara: "Sold out", secunderabad: "Available", soldToday: 0, pastBills: 212, availabilityNotes: { banjara: "Since 11:30 · Fish (basa) out of stock" } },
];

const menuDishSeed = [
	...starterDishes.map((dish) => ({ ...dish, category: "Starters" })),
	{ name: "Butter Chicken", price: 380, type: "Non-veg", station: "Main kitchen", category: "Main Course", banjara: "Available", secunderabad: "Available", soldToday: 11 },
	{ name: "Dal Makhani", price: 260, type: "Veg", station: "Main kitchen", category: "Main Course", banjara: "Available", secunderabad: "Available", soldToday: 8 },
	{ name: "Chicken Biryani", price: 350, type: "Non-veg", station: "Main kitchen", category: "Rice", banjara: "Available", secunderabad: "Available", soldToday: 28, description: "Hyderabadi dum biryani with bone-in chicken, basmati rice and fried onions.", gst: "5% · restaurant service", preparationTime: "18 min", ingredients: Array.from({ length: 6 }, (_, index) => ({ name: `Ingredient ${index + 1}`, quantity: "" })), recipeDeduction: false, lastThuSold: 25, last7Days: 186, last7DaysRevenue: 65100, banjaraSold: 18, secunderabadSold: 10 },
	{ name: "Butter Naan", price: 60, type: "Veg", station: "Tandoor", category: "Breads", banjara: "Available", secunderabad: "Available", soldToday: 64 },
	{ name: "Kulfi", price: 130, type: "Veg", station: "Main kitchen", category: "Desserts", banjara: "Available", secunderabad: "Unavailable", soldToday: 6 },
	{ name: "Mango Lassi", price: 140, type: "Veg", station: "Bar", category: "Beverages", banjara: "Temporarily unavailable", secunderabad: "Available", soldToday: 15, availabilityNotes: { banjara: "Until tomorrow · mango pulp out" } },
];

const tabs = ["Overview", "Categories", "Dishes", "Availability", "Kitchen stations"];
const SELECTED_MENU_STORAGE_KEY = "kollector_selected_menu_id";
const CATEGORY_CACHE_KEY = "kollector_categories_by_menu";
const isUuid = (value) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const categoryCodeFromName = (name) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");

const readCachedCategories = (menuId) => {
	try {
		const cache = JSON.parse(localStorage.getItem(CATEGORY_CACHE_KEY) || "{}");
		return Array.isArray(cache[String(menuId)]) ? cache[String(menuId)] : [];
	} catch {
		return [];
	}
};

const writeCachedCategories = (menuId, categories) => {
	try {
		const cache = JSON.parse(localStorage.getItem(CATEGORY_CACHE_KEY) || "{}");
		cache[String(menuId)] = categories;
		localStorage.setItem(CATEGORY_CACHE_KEY, JSON.stringify(cache));
	} catch {
		// The server remains the source of truth if browser storage is unavailable.
	}
};

function Categories({ onDetailChange, restaurantOutletId }) {
	const [categories, setCategories] = useState(() => readCachedCategories(localStorage.getItem(SELECTED_MENU_STORAGE_KEY) || ""));
	const [isLoadingCategories, setIsLoadingCategories] = useState(true);
	const [dishLoadError, setDishLoadError] = useState("");
	const [isSavingDish, setIsSavingDish] = useState(false);
	const [menus, setMenus] = useState([]);
	const [selectedMenuId, setSelectedMenuId] = useState(() => localStorage.getItem(SELECTED_MENU_STORAGE_KEY) || "");
	const [menusLoading, setMenusLoading] = useState(true);
	const [menuLoadError, setMenuLoadError] = useState("");
	const [categoryLoadError, setCategoryLoadError] = useState("");
	const [isSavingCategory, setIsSavingCategory] = useState(false);
	const [activeTab, setActiveTab] = useState("Categories");
	const [dialog, setDialog] = useState(null);
	const [categoryDeleteTarget, setCategoryDeleteTarget] = useState(null);
	const [isDeletingCategory, setIsDeletingCategory] = useState(false);
	const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
	const [selectedCategory, setSelectedCategory] = useState(null);
	const [selectedDish, setSelectedDish] = useState(null);
	const [showAddDish, setShowAddDish] = useState(false);
	const [isDishFormPage, setIsDishFormPage] = useState(false);
	const [dishFormReturnCategory, setDishFormReturnCategory] = useState(null);
	const [dishesByCategory, setDishesByCategory] = useState({ Starters: starterDishes });
	const [dishDraft, setDishDraft] = useState({ name: "Paneer Lababdar", description: "Paneer in a rich tomato and cashew gravy.", price: "0", type: "Veg", station: "", category: "Main Course", gst: "5%", preparationTime: "15 min" });
	const [dishAvailability, setDishAvailability] = useState({ banjara: false, secunderabad: false });
	const [dishPhoto, setDishPhoto] = useState(null);
	const [dishPhotoRemoved, setDishPhotoRemoved] = useState(false);
	const [dishToast, setDishToast] = useState("");
	const [ingredients, setIngredients] = useState([]);
	const [dishSearch, setDishSearch] = useState("");
	const [dishFilters, setDishFilters] = useState({ category: "All", type: "All", station: "All", availability: "All", status: "Active" });
	const [availabilityBranch, setAvailabilityBranch] = useState("banjara");
	const [availabilityFilter, setAvailabilityFilter] = useState("all");
	const [selectedDishNames, setSelectedDishNames] = useState([]);
	const [editingDish, setEditingDish] = useState(null);
	const [dishActionMenu, setDishActionMenu] = useState(null);
	const [removalTarget, setRemovalTarget] = useState(null);
	const [removalChoice, setRemovalChoice] = useState("deactivate");
	const [draft, setDraft] = useState({ name: "", description: "", position: "", station: "Main kitchen", isActive: false });
	const [draggedIndex, setDraggedIndex] = useState(null);
	const activeCount = useMemo(() => categories.filter((category) => category.status === "Active").length, [categories]);
	const dishCount = useMemo(() => categories.reduce((total, category) => total + Number(category.dishes), 0), [categories]);

	const unwrapMenus = (payload) => payload?.data?.menus || payload?.menus || payload?.data?.items || payload?.items || payload?.data || payload;
	const unwrapCategories = (payload) => payload?.data?.categories || payload?.categories || payload?.data?.items || payload?.items || payload?.data || payload;

	const loadMenus = async () => {
		setMenusLoading(true);
		setMenuLoadError("");
		try {
			const payload = await menuApi.list();
			const rows = unwrapMenus(payload);
			if (!Array.isArray(rows)) throw new Error("The menu response did not contain a menu list.");
			const normalized = rows.map((menu) => ({ ...menu, id: menu.id ?? menu._id ?? menu.menuId, name: menu.name || menu.title || "Menu" }));
			setMenus(normalized);
			if (normalized.length === 0) setIsLoadingCategories(false);
			setSelectedMenuId((current) => {
				const savedMenuId = localStorage.getItem(SELECTED_MENU_STORAGE_KEY);
				const preferredMenuId = [current, savedMenuId].find((menuId) => menuId && normalized.some((menu) => String(menu.id) === String(menuId)));
				const nextMenuId = String(preferredMenuId || normalized[0]?.id || "");
				if (nextMenuId) localStorage.setItem(SELECTED_MENU_STORAGE_KEY, nextMenuId);
				else localStorage.removeItem(SELECTED_MENU_STORAGE_KEY);
				return nextMenuId;
			});
		} catch (error) {
			setMenuLoadError(error?.message || "Could not load menus.");
			setIsLoadingCategories(false);
		} finally {
			setMenusLoading(false);
		}
	};

	useEffect(() => { loadMenus(); }, []);

	useEffect(() => {
		if (activeTab !== "Categories") return undefined;
		if (menusLoading || !selectedMenuId) return undefined;
		let active = true;
		const cachedRows = readCachedCategories(selectedMenuId);
		menuApi.listCategories({ menuId: selectedMenuId })
			.then((payload) => {
				if (!active) return;
				const rows = unwrapCategories(payload);
				if (!Array.isArray(rows)) throw new Error("The category response did not contain a category list.");
				const normalizeCategory = (category) => ({
					...category,
					id: category.id ?? category._id ?? category.categoryId,
					name: category.name || category.title || "Category",
					dishes: Number(category.dishesCount ?? category.dishCount ?? category.dishes?.length ?? category.dishes ?? 0),
					available: Number(category.availableNow ?? category.availableCount ?? 0),
					stations: category.stations || category.kitchenStationNames || category.defaultKitchenStation || "—",
					status: String(category.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "Active" : "Inactive",
				});
				const merged = new Map(cachedRows.map((category) => [String(category.id ?? category._id ?? category.categoryId ?? category.name), category]));
				rows.map(normalizeCategory).forEach((category) => merged.set(String(category.id ?? category._id ?? category.categoryId ?? category.name), category));
				const nextCategories = [...merged.values()];
				setCategories(nextCategories);
				writeCachedCategories(selectedMenuId, nextCategories);
				setCategoryLoadError("");
			})
			.catch((error) => { if (active) setCategoryLoadError(error?.message || "Could not load categories."); })
			.finally(() => { if (active) setIsLoadingCategories(false); });
		return () => { active = false; };
	}, [selectedMenuId, activeTab, menusLoading]);

	useEffect(() => {
		if (!selectedMenuId || activeTab !== "Dishes") return undefined;
		let active = true;
		menuApi.listItems({ menuId: selectedMenuId })
			.then((payload) => {
				if (!active) return;
				const rows = payload?.data?.items || payload?.items || payload?.data?.menuItems || payload?.menuItems || payload?.data || payload;
				if (!Array.isArray(rows)) throw new Error("The menu items response did not contain an item list.");
				const normalized = rows.map((item) => {
					const category = categories.find((candidate) => String(candidate.id) === String(item.categoryId) || candidate.name === item.categoryName || candidate.name === item.category);
					return {
						...item,
						id: item.id ?? item._id ?? item.itemId,
						name: item.name || item.itemName || "Menu item",
						category: category?.name || item.categoryName || item.category || "Uncategorized",
						categoryId: item.categoryId ?? category?.id,
						price: Number(item.price ?? item.sellingPrice ?? 0),
						station: item.station || item.kitchenStation || item.defaultKitchenStation || "—",
						type: item.type || item.foodType || "Veg",
						status: String(item.status || "ACTIVE").toUpperCase() === "ACTIVE" ? "Active" : "Inactive",
						banjara: item.banjara || item.branchAvailability?.["Banjara Hills"] || "Available",
						secunderabad: item.secunderabad || item.branchAvailability?.Secunderabad || "Available",
						soldToday: Number(item.soldToday ?? item.quantitySoldToday ?? 0),
					};
				});
				const grouped = normalized.reduce((groups, item) => ({ ...groups, [item.category]: [...(groups[item.category] || []), item] }), {});
				setDishesByCategory((current) => ({ ...current, ...grouped }));
				setDishLoadError("");
			})
			.catch((error) => { if (active) setDishLoadError(error?.message || "Could not load menu items."); });
		return () => { active = false; };
	}, [selectedMenuId, activeTab, categories]);

	const openForm = async (category) => {
		const categoryIndex = categories.indexOf(category);
		let source = category;
		if (category?.id) {
			try {
				const payload = await menuApi.getCategory(category.id);
				source = payload?.data?.category || payload?.category || payload?.data || payload || category;
			} catch (error) {
				setCategoryLoadError(error?.message || "Could not load category details.");
				return;
			}
		}
		setDraft(source ? {
			name: source.name,
			description: source.description || "",
			position: source.position ?? (categoryIndex > 0 ? categories[categoryIndex - 1].name : ""),
			station: source.stations === "—" ? "" : String(source.stations || source.defaultKitchenStation || "").split(" · ")[0],
			isActive: String(source.status || "ACTIVE").toUpperCase() === "ACTIVE",
		} : { name: "", description: "", position: "", station: "Main kitchen", isActive: false });
		setDialog({ type: source ? "edit" : "add", category: source });
	};

	const startCategoryCreation = () => {
		setCategoryLoadError("");
		setDishLoadError("");
		setActiveTab("Categories");
		setSelectedCategory(null);
		setSelectedDish(null);
		setEditingDish(null);
		setShowAddDish(false);
		setIsDishFormPage(false);
		setDraft({ name: "", description: "", position: "", station: "Main kitchen", isActive: false });
		setDialog({ type: "add", category: null });
		onDetailChange?.("Categories");
	};

	const saveCategory = async (event) => {
		event.preventDefault();
		const name = draft.name.trim();
		if (!name) return;
		const categoryCode = categoryCodeFromName(name);
		const duplicateCategory = categories.find((category) => {
			const categoryId = category.id ?? category._id ?? category.categoryId;
			const editingCategoryId = dialog?.category?.id ?? dialog?.category?._id ?? dialog?.category?.categoryId;
			if (dialog?.type === "edit" && String(categoryId) === String(editingCategoryId)) return false;
			return categoryCodeFromName(category.code || category.name || "") === categoryCode;
		});
		if (duplicateCategory) {
			setCategoryLoadError(`A category named “${duplicateCategory.name}” already uses this menu code. Choose a different category name.`);
			return;
		}
		const changes = {
			name,
			description: draft.description.trim(),
			position: draft.position,
			stations: draft.station || "—",
			status: draft.isActive ? "Active" : "Inactive",
		};
		if (dialog.type === "edit") {
			const originalCategory = dialog.category;
			const categoryId = originalCategory.id ?? originalCategory._id ?? originalCategory.categoryId;
			setIsSavingCategory(true);
			setCategoryLoadError("");
			try {
				const payload = await menuApi.updateCategory(categoryId, {
					name,
					description: draft.description.trim(),
					sortOrder: draft.position ? Math.max(0, categories.findIndex((item) => item.name === draft.position) + 1) : 0,
					defaultKitchenStation: draft.station || undefined,
				});
				const saved = payload?.data?.category || payload?.category || payload?.data || payload || {};
				const updatedCategory = { ...originalCategory, ...saved, ...changes, id: saved.id ?? saved._id ?? saved.categoryId ?? categoryId, status: String(saved.status || (draft.isActive ? "ACTIVE" : "INACTIVE")).toUpperCase() === "ACTIVE" ? "Active" : "Inactive" };
				setCategories((current) => {
					const currentIndex = current.findIndex((item) => String(item.id) === String(categoryId));
					const next = current.map((category) => String(category.id) === String(categoryId) ? updatedCategory : category);
					const [moved] = next.splice(currentIndex, 1);
					const positionIndex = next.findIndex((category) => category.name === draft.position);
					next.splice(positionIndex < 0 ? 0 : positionIndex + 1, 0, moved || updatedCategory);
					return next;
				});
				if (selectedCategory && String(selectedCategory.id) === String(categoryId)) setSelectedCategory(updatedCategory);
			} catch (error) {
				setCategoryLoadError(error?.message || "Could not update category.");
				return;
			} finally {
				setIsSavingCategory(false);
			}
		} else {
			setIsSavingCategory(true);
			setCategoryLoadError("");
			const positionIndex = categories.findIndex((item) => item.name === draft.position);
			const displayOrder = positionIndex < 0 ? categories.length : positionIndex + 1;
			try {
				const payload = await menuApi.createCategory({
					name,
					description: draft.description.trim(),
					displayOrder,
					isActive: draft.isActive,
				});
				const created = payload?.data?.category || payload?.category || payload?.data || payload || {};
				const category = {
					...changes,
					...created,
					id: created.id ?? created._id ?? created.categoryId,
					name: created.name || name,
					dishes: Number(created.dishesCount ?? created.dishCount ?? 0),
					available: Number(created.availableNow ?? created.availableCount ?? 0),
					stations: created.stations || created.defaultKitchenStation || draft.station || "—",
					status: String(created.status || (draft.isActive ? "ACTIVE" : "INACTIVE")).toUpperCase() === "ACTIVE" ? "Active" : "Inactive",
				};
				setCategories((current) => {
					const next = [...current];
					next.splice(Math.min(displayOrder - 1, next.length), 0, category);
					writeCachedCategories(selectedMenuId, next);
					return next;
				});
			} catch (error) {
				const message = error?.message || "Could not create category.";
				setCategoryLoadError(/code already exists|duplicate.*code|category.*exists/i.test(message)
					? `${message} Choose a different category name and try again.`
					: message);
				return;
			} finally {
				setIsSavingCategory(false);
			}
		}
		setDialog(null);
	};

	const deleteCategory = async () => {
		const category = categoryDeleteTarget;
		const categoryId = category?.id ?? category?._id ?? category?.categoryId;
		if (!category || !categoryId) {
			setCategoryLoadError("This category has no ID and cannot be deleted.");
			return;
		}
		setIsDeletingCategory(true);
		setCategoryLoadError("");
		try {
			await menuApi.deleteCategory(categoryId);
			const nextCategories = categories.filter((item) => String(item.id ?? item._id ?? item.categoryId) !== String(categoryId));
			setCategories(nextCategories);
			if (selectedMenuId) writeCachedCategories(selectedMenuId, nextCategories);
			if (selectedCategory && String(selectedCategory.id ?? selectedCategory._id ?? selectedCategory.categoryId) === String(categoryId)) {
				setSelectedCategory(null);
				setSelectedDish(null);
				onDetailChange?.("Categories");
			}
			setCategoryDeleteTarget(null);
		} catch (error) {
			setCategoryLoadError(error?.message || "Could not delete this category.");
		} finally {
			setIsDeletingCategory(false);
		}
	};

	const updateCategoryStatus = async (category, isActive) => {
		const categoryId = category?.id ?? category?._id ?? category?.categoryId;
		if (!categoryId) {
			setCategoryLoadError("This category has no ID and cannot be updated.");
			return false;
		}
		setIsSavingCategory(true);
		setCategoryLoadError("");
		try {
			const payload = await menuApi.updateCategoryStatus(categoryId, { status: isActive ? "ACTIVE" : "INACTIVE" });
			const saved = payload?.data?.category || payload?.category || payload?.data || payload || {};
			const updated = { ...category, ...saved, status: String(saved.status || (isActive ? "ACTIVE" : "INACTIVE")).toUpperCase() === "ACTIVE" ? "Active" : "Inactive" };
			if (isActive) {
				setCategories((current) => current.map((item) => String(item.id ?? item._id ?? item.categoryId) === String(categoryId) ? updated : item));
			} else {
				setCategories((current) => current.filter((item) => String(item.id ?? item._id ?? item.categoryId) !== String(categoryId)));
			}
			if (selectedCategory && String(selectedCategory.id ?? selectedCategory._id ?? selectedCategory.categoryId) === String(categoryId)) setSelectedCategory(updated);
			return true;
		} catch (error) {
			setCategoryLoadError(error?.message || "Could not update category status.");
			return false;
		} finally {
			setIsSavingCategory(false);
		}
	};
	const addDish = async (event) => {
		event.preventDefault();
		const name = dishDraft.name.trim();
		const price = Number(dishDraft.price);
		if (!name || !Number.isFinite(price) || price <= 0 || !dishDraft.station) {
			setDishLoadError("Enter a dish name, a price above zero, and a kitchen station before saving.");
			return;
		}
		const targetCategory = editingDish
			? categories.find((category) => category.name === dishDraft.category) || categories[0]
			: selectedCategory || categories.find((category) => category.name === dishDraft.category) || categories[0];
		if (!editingDish && !selectedMenuId) {
			setDishLoadError("Create a menu before saving this dish.");
			return;
		}
		if (!editingDish && !isUuid(selectedMenuId)) {
			setDishLoadError("The selected menu does not have a valid ID. Refresh menus and select a saved menu.");
			return;
		}
		const selectedMenu = menus.find((menu) => String(menu.id) === String(selectedMenuId));
		const selectedOutletId = restaurantOutletId
			|| selectedMenu?.restaurantOutletId
			|| selectedMenu?.restaurantOutlet?.id
			|| selectedMenu?.restaurantOutlet?._id;
		if (!editingDish && !selectedOutletId) {
			setDishLoadError("This menu is not linked to a restaurant outlet. Select a linked menu or contact your administrator.");
			return;
		}
		const menuCategoryId = targetCategory?.id ?? targetCategory?._id ?? targetCategory?.categoryId;
		if (!editingDish && !isUuid(menuCategoryId)) {
			setDishLoadError("Select a category saved to the menu before adding a dish.");
			return;
		}
		if (editingDish) {
			const sourceCategory = editingDish.category || targetCategory.name;
			const updatedDish = { ...editingDish, name, price, type: dishDraft.type, station: dishDraft.station, category: targetCategory.name, description: dishDraft.description.trim(), gst: dishDraft.gst, preparationTime: dishDraft.preparationTime, banjara: dishAvailability.banjara ? "Available" : "Unavailable", secunderabad: dishAvailability.secunderabad ? "Available" : "Unavailable", photoName: dishPhoto?.name || (dishPhotoRemoved ? "" : editingDish.photoName || "") };
			setDishesByCategory((current) => {
				const sourceRows = current[sourceCategory] || menuDishSeed.filter((dish) => dish.category === sourceCategory);
				const updatedSourceRows = sourceRows.filter((dish) => dish.name !== editingDish.name);
				if (sourceCategory === targetCategory.name) {
					return { ...current, [targetCategory.name]: [...updatedSourceRows, updatedDish] };
				}
				const targetRows = current[targetCategory.name] || menuDishSeed.filter((dish) => dish.category === targetCategory.name);
				return { ...current, [sourceCategory]: updatedSourceRows, [targetCategory.name]: [...targetRows, updatedDish] };
			});
			if (sourceCategory !== targetCategory.name) {
				setCategories((current) => current.map((category) => category.name === sourceCategory ? { ...category, dishes: Math.max(0, Number(category.dishes) - 1), available: Math.max(0, Number(category.available) - 1) } : category.name === targetCategory.name ? { ...category, dishes: Number(category.dishes) + 1, available: Number(category.available) + 1 } : category));
			}
			setEditingDish(null);
			setShowAddDish(false);
			setIsDishFormPage(false);
			setSelectedCategory(null);
			setDishToast({ name, category: targetCategory, message: `${name} saved. The POS at both branches is updated.` });
			onDetailChange?.("Dishes");
			return;
		}
		setIsSavingDish(true);
		setDishLoadError("");
		try {
			const payload = await menuApi.createItem({
				menu: selectedMenuId,
				restaurantOutletId: selectedOutletId,
				menuCategoryId,
				name,
				description: dishDraft.description.trim(),
				price,
				type: dishDraft.type,
				station: dishDraft.station,
				gst: dishDraft.gst,
				preparationTime: dishDraft.preparationTime,
				ingredients,
				availability: { banjaraHills: dishAvailability.banjara, secunderabad: dishAvailability.secunderabad },
				status: "ACTIVE",
			});
			const created = payload?.data?.item || payload?.item || payload?.data?.menuItem || payload?.menuItem || payload?.data || payload || {};
			const createdDish = {
				name: created.name || created.itemName || name,
				...created,
				id: created.id ?? created._id ?? created.itemId,
				category: targetCategory.name,
				categoryId: created.categoryId ?? targetCategory.id,
				price: Number(created.price ?? price),
				type: created.type || created.foodType || dishDraft.type,
				station: created.station || created.kitchenStation || dishDraft.station,
				description: created.description ?? dishDraft.description.trim(),
				gst: created.gst || dishDraft.gst,
				preparationTime: created.preparationTime || dishDraft.preparationTime,
				ingredients: created.ingredients || ingredients,
				photoName: created.photoName || dishPhoto?.name || "",
				banjara: created.banjara || (dishAvailability.banjara ? "Available" : "Unavailable"),
				secunderabad: created.secunderabad || (dishAvailability.secunderabad ? "Available" : "Unavailable"),
				soldToday: Number(created.soldToday || 0),
			};
			setDishesByCategory((current) => ({
				...current,
				[targetCategory.name]: [...(current[targetCategory.name] || menuDishSeed.filter((dish) => dish.category === targetCategory.name)), createdDish],
			}));
			const updatedTargetCategory = { ...targetCategory, dishes: Number(targetCategory.dishes) + 1, available: Number(targetCategory.available) + Number(dishAvailability.banjara || dishAvailability.secunderabad) };
			setCategories((current) => current.map((category) => category === targetCategory || String(category.id) === String(targetCategory.id) ? updatedTargetCategory : category));
			setActiveTab("Dishes");
			setSelectedCategory(null);
			setSelectedDish(null);
			setDishFormReturnCategory(null);
			setDishSearch("");
			setDishFilters({ category: "All", type: "All", station: "All", availability: "All", status: "Active" });
			onDetailChange?.("Dishes");
			setShowAddDish(false);
			setIsDishFormPage(false);
			setDishDraft({ name: "", description: "", price: "", type: "Veg", station: "", category: targetCategory.name, gst: "5%", preparationTime: "15 min" });
			setDishAvailability({ banjara: false, secunderabad: false });
			setDishPhoto(null);
			setDishPhotoRemoved(false);
			setIngredients([]);
		} catch (error) {
			setDishLoadError(error?.message || "Could not create dish.");
		} finally {
			setIsSavingDish(false);
		}
	};
	const openAddDishPage = (categoryName = "Main Course") => {
		setDishLoadError("");
		setDishFormReturnCategory(selectedCategory);
		setSelectedCategory(null);
		setEditingDish(null);
		setDishDraft({ name: "Paneer Lababdar", description: "Paneer in a rich tomato and cashew gravy.", price: "0", type: "Veg", station: "", category: categoryName, gst: "5%", preparationTime: "15 min" });
		setDishAvailability({ banjara: false, secunderabad: false });
		setDishPhoto(null);
		setDishPhotoRemoved(false);
		setIngredients([]);
		setIsDishFormPage(true);
		setShowAddDish(false);
		onDetailChange?.("Add dish");
	};
	const closeDishForm = () => {
		const returnToDishDetail = editingDish && selectedDish;
		setIsDishFormPage(false);
		setShowAddDish(false);
		setEditingDish(null);
		if (returnToDishDetail) {
			setSelectedCategory(categories.find((category) => category.name === returnToDishDetail.category) || null);
			setSelectedDish(returnToDishDetail);
			onDetailChange?.(`Dish detail: ${returnToDishDetail.name}`);
		} else {
			setSelectedCategory(dishFormReturnCategory);
			onDetailChange?.(dishFormReturnCategory || "Dishes");
		}
	};
	const openEditDishPage = async (dish, category) => {
		let sourceDish = dish;
		const dishId = dish.id ?? dish._id ?? dish.itemId;
		if (dishId) {
			try {
				const payload = await menuApi.getItem(dishId);
				sourceDish = payload?.data?.item || payload?.item || payload?.data?.menuItem || payload?.menuItem || payload?.data || payload || dish;
			} catch (error) {
				setDishLoadError(error?.message || "Could not load dish details.");
				return;
			}
		}
		setDishFormReturnCategory(null);
		setSelectedCategory(category);
		setEditingDish({ ...dish, ...sourceDish, id: sourceDish.id ?? sourceDish._id ?? sourceDish.itemId ?? dishId });
		setDishDraft({ name: sourceDish.name || sourceDish.itemName || dish.name, description: sourceDish.description || "", price: String(sourceDish.price ?? sourceDish.sellingPrice ?? dish.price), type: sourceDish.type || sourceDish.foodType || dish.type, station: sourceDish.station || sourceDish.kitchenStation || dish.station, category: sourceDish.categoryName || sourceDish.category || dish.category, gst: sourceDish.gst || "5%", preparationTime: sourceDish.preparationTime || "15 min" });
		setDishAvailability({ banjara: (sourceDish.banjara || sourceDish.branchAvailability?.["Banjara Hills"] || dish.banjara) === "Available", secunderabad: (sourceDish.secunderabad || sourceDish.branchAvailability?.Secunderabad || dish.secunderabad) === "Available" });
		setDishPhoto(null);
		setDishPhotoRemoved(false);
		setIngredients(sourceDish.ingredients || []);
		setDishToast("");
		setDishLoadError("");
		setIsDishFormPage(true);
		setShowAddDish(false);
		onDetailChange?.(`Edit dish: ${sourceDish.name || sourceDish.itemName || dish.name}`);
	};
	const openDishDetail = async (dish, category) => {
		let sourceDish = dish;
		const dishId = dish.id ?? dish._id ?? dish.itemId;
		if (dishId) {
			try {
				const payload = await menuApi.getItem(dishId);
				sourceDish = payload?.data?.item || payload?.item || payload?.data?.menuItem || payload?.menuItem || payload?.data || payload || dish;
			} catch (error) {
				setDishLoadError(error?.message || "Could not load dish details.");
				return;
			}
		}
		setSelectedCategory(category);
		setSelectedDish({ ...dish, ...sourceDish, id: sourceDish.id ?? sourceDish._id ?? sourceDish.itemId ?? dishId });
		setIsDishFormPage(false);
		setDishToast("");
		setDishLoadError("");
		onDetailChange?.(`Dish detail: ${sourceDish.name || sourceDish.itemName || dish.name}`);
	};
	const duplicateDish = () => {
		const copy = { ...selectedDish, name: `${selectedDish.name} copy`, soldToday: 0 };
		setDishesByCategory((current) => {
			const rows = current[selectedDish.category] || menuDishSeed.filter((dish) => dish.category === selectedDish.category);
			return { ...current, [selectedDish.category]: [...rows, copy] };
		});
		setSelectedDish(copy);
		setCategories((current) => current.map((category) => category.name === copy.category ? { ...category, dishes: Number(category.dishes) + 1 } : category));
	};
	const toggleDishStatus = () => {
		const nextStatus = selectedDish.status === "Inactive" ? "Active" : "Inactive";
		const updatedDish = { ...selectedDish, status: nextStatus };
		setSelectedDish(updatedDish);
		setDishesByCategory((current) => {
			const rows = current[selectedDish.category] || menuDishSeed.filter((dish) => dish.category === selectedDish.category);
			return { ...current, [selectedDish.category]: rows.map((dish) => dish.name === selectedDish.name ? updatedDish : dish) };
		});
	};
	const confirmDishRemoval = () => {
		if (!removalTarget) return;
		const categoryName = removalTarget.category;
		const rows = dishesByCategory[categoryName] || menuDishSeed.filter((dish) => dish.category === categoryName);
		const category = categories.find((item) => item.name === categoryName);
		if (removalChoice === "delete") {
			setDishesByCategory((current) => ({ ...current, [categoryName]: rows.filter((dish) => dish.name !== removalTarget.name) }));
			setCategories((current) => current.map((item) => item.name === categoryName ? { ...item, dishes: Math.max(0, Number(item.dishes) - 1) } : item));
			setDishToast({ name: removalTarget.name, category, message: `${removalTarget.name} was permanently deleted.` });
		} else {
			setDishesByCategory((current) => ({ ...current, [categoryName]: rows.map((dish) => dish.name === removalTarget.name ? { ...dish, status: "Inactive" } : dish) }));
			setDishToast({ name: removalTarget.name, category, message: `${removalTarget.name} was deactivated. It is hidden from the POS at both branches.` });
		}
		setRemovalTarget(null);
		setDishActionMenu(null);
		setSelectedDishNames((current) => current.filter((name) => name !== removalTarget.name));
	};
	const updateBranchAvailability = (dish, status) => {
		const categoryName = dish.category;
		setDishesByCategory((current) => {
			const rows = current[categoryName] || menuDishSeed.filter((item) => item.category === categoryName);
			return { ...current, [categoryName]: rows.map((item) => item.name === dish.name ? { ...item, [availabilityBranch]: status } : item) };
		});
	};
	const markAllAvailable = () => {
		setDishesByCategory((current) => {
			const next = { ...current };
			categories.forEach((category) => {
				const rows = next[category.name] || menuDishSeed.filter((dish) => dish.category === category.name);
				next[category.name] = rows.map((dish) => ({ ...dish, [availabilityBranch]: "Available" }));
			});
			return next;
		});
	};
	const allDishes = categories.flatMap((category) => {
		const categoryRows = dishesByCategory[category.name] || (category.name === "Starters" ? starterDishes : menuDishSeed.filter((dish) => dish.category === category.name));
		return categoryRows.map((dish) => ({ ...dish, category: category.name }));
	});
	const availabilityRows = allDishes.filter((dish) => {
		const category = categories.find((item) => item.name === dish.category);
		return category?.status === "Active" && (dish.status || "Active") === "Active";
	});
	const visibleDishes = allDishes.filter((dish) => {
		const query = dishSearch.trim().toLowerCase();
		const matchesSearch = !query || `${dish.name} ${dish.category} ${dish.station}`.toLowerCase().includes(query);
		const matchesCategory = dishFilters.category === "All" || dish.category === dishFilters.category;
		const matchesType = dishFilters.type === "All" || dish.type === dishFilters.type;
		const matchesStation = dishFilters.station === "All" || dish.station === dishFilters.station;
		const branchAvailability = dish.banjara === "Unavailable" ? "Unavailable · Banjara Hills" : dish.secunderabad === "Unavailable" ? "Unavailable · Secunderabad" : dish.banjara === "Sold out" ? "Sold out · Banjara Hills" : "Available";
		const matchesAvailability = dishFilters.availability === "All" || branchAvailability.startsWith(dishFilters.availability);
		const category = categories.find((item) => item.name === dish.category);
		const matchesStatus = dishFilters.status === "All" || (dish.status || category?.status || "Active") === dishFilters.status;
		return matchesSearch && matchesCategory && matchesType && matchesStation && matchesAvailability && matchesStatus;
	});
	const categoryDishes = selectedCategory
		? dishesByCategory[selectedCategory.name] || menuDishSeed.filter((dish) => dish.category === selectedCategory.name).length > 0 && menuDishSeed.filter((dish) => dish.category === selectedCategory.name) || Array.from({ length: Number(selectedCategory.dishes) || 0 }, (_, index) => ({
			name: `${selectedCategory.name} dish ${index + 1}`,
			price: 220 + index * 20,
			type: index % 2 === 0 ? "Veg" : "Non-veg",
			station: selectedCategory.stations.split(" · ")[0],
			banjara: "Available",
			secunderabad: "Available",
			soldToday: 0,
		}))
		: [];
	const soldToday = categoryDishes.reduce((total, dish) => total + Number(dish.soldToday || 0), 0);
	const revenueToday = categoryDishes.reduce((total, dish) => total + Number(dish.price || 0) * Number(dish.soldToday || 0), 0);
	const availableNow = categoryDishes.filter((dish) => dish.banjara === "Available").length;
	const priceValues = categoryDishes.map((dish) => Number(dish.price)).filter(Number.isFinite);
	const priceRange = priceValues.length ? `₹${Math.min(...priceValues)}–${Math.max(...priceValues)}` : "—";
	const isDishDirty = Boolean(editingDish && (
		dishDraft.name !== editingDish.name
		|| dishDraft.description !== (editingDish.description || (editingDish.name === "Chicken Biryani" ? "Hyderabadi dum biryani with bone-in chicken, basmati rice and fried onions." : ""))
		|| Number(dishDraft.price) !== Number(editingDish.price)
		|| dishDraft.type !== editingDish.type
		|| dishDraft.station !== editingDish.station
		|| dishDraft.category !== editingDish.category
		|| dishDraft.gst !== (editingDish.gst || "5%")
		|| dishDraft.preparationTime !== (editingDish.preparationTime || (editingDish.name === "Chicken Biryani" ? "20 min" : "15 min"))
		|| dishAvailability.banjara !== (editingDish.banjara === "Available")
		|| dishAvailability.secunderabad !== (editingDish.secunderabad === "Available")
		|| dishPhoto !== null
		|| dishPhotoRemoved
	));

	const moveCategory = (from, to) => {
		if (to < 0 || to >= categories.length) return;
		setCategories((current) => {
			const next = [...current];
			const [item] = next.splice(from, 1);
			next.splice(to, 0, item);
			return next;
		});
	};

	return (
		<section className="min-h-full px-2 py-2 sm:px-2.5" aria-label="Menu categories">
			{selectedDish && !isDishFormPage ? (
				<section className="pt-2" aria-label={`${selectedDish.name} details`}>
					<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
						<div className="flex flex-wrap items-center gap-2 text-[10px]">
							<span className={`rounded-full border px-2 py-1 font-semibold ${selectedDish.status === "Inactive" ? "border-[#ded8ce] bg-[#f1eee9] text-[#706962]" : "border-[#8bc6a1] bg-[#e6f3eb] text-[#28734e]"}`}>{selectedDish.status || "Active"}</span>
							<span className={`inline-flex items-center gap-1 ${selectedDish.type === "Veg" ? "text-[#4e7757]" : "text-[#a33a32]"}`}><span className={`h-2.5 w-2.5 rounded-[2px] border ${selectedDish.type === "Veg" ? "border-[#68a47a]" : "border-[#d36a5d]"}`} /><span className={`h-1 w-1 rounded-full ${selectedDish.type === "Veg" ? "bg-[#529462]" : "bg-[#c7463b]"}`} />{selectedDish.type}</span>
							<span className="text-[#766e66]">·</span><span className="text-[#766e66]">{selectedDish.category} · {selectedDish.station}</span>
						</div>
						<div className="flex gap-2"><button type="button" onClick={duplicateDish} className="h-9 rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[10px] font-semibold hover:bg-[#f8f5f1]">Duplicate</button><button type="button" onClick={toggleDishStatus} className="h-9 rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[10px] font-semibold hover:bg-[#f8f5f1]">{selectedDish.status === "Inactive" ? "Activate" : "Deactivate"}</button><button type="button" onClick={() => openEditDishPage(selectedDish, categories.find((category) => category.name === selectedDish.category) || selectedCategory)} className="h-9 rounded-[7px] bg-[#201e1b] px-3 text-[10px] font-semibold text-white hover:bg-[#35312d]">Edit dish</button></div>
					</div>
					<div className="grid grid-cols-[minmax(200px,1fr)_minmax(260px,1.18fr)_minmax(240px,1.18fr)] items-stretch gap-3 max-[920px]:grid-cols-2 max-[650px]:grid-cols-1">
						<section className="min-h-[420px] rounded-[10px] border border-[#e9e3dc] bg-white p-3.5">
							<div className="grid min-h-[196px] place-items-center rounded-[10px] bg-[#f0e8db] text-[12px] font-medium text-[#8b7455]">{selectedDish.photoName ? selectedDish.photoName : `[${selectedDish.name.toUpperCase()} PHOTO]`}</div>
							{selectedDish.description && <p className="mt-3 text-[11px] leading-[17px] text-[#37322e]">{selectedDish.description}</p>}
						</section>
						<section className="min-h-[420px] rounded-[10px] border border-[#e9e3dc] bg-white p-3.5">
							<h2 className="text-[13px] font-bold">Pricing and kitchen</h2>
							<dl className="mt-2 divide-y divide-[#eee9e2] text-[11px]">
								{[["Price", `₹${Number(selectedDish.price).toLocaleString("en-IN")}`], ["GST", selectedDish.gst || "5% · restaurant service"], ["Category", selectedDish.category], ["Kitchen station", selectedDish.station], ["Preparation time", selectedDish.preparationTime || "15 min"]].map(([label, value]) => <div key={label} className="flex min-h-[36px] items-center justify-between gap-3"><dt className="text-[#827970]">{label}</dt><dd className="text-right font-medium text-[#292522]">{value}</dd></div>)}
								{[["Banjara Hills", selectedDish.banjara], ["Secunderabad", selectedDish.secunderabad]].map(([label, value]) => <div key={label} className="flex min-h-[38px] items-center justify-between gap-3"><dt className="text-[#827970]">{label}</dt><dd><span className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${value === "Available" ? "border-[#8bc6a1] bg-[#e6f3eb] text-[#28734e]" : "border-[#e5be67] bg-[#fff4d9] text-[#805b12]"}`}>{value}</span></dd></div>)}
								{selectedDish.ingredients?.length > 0 && <div className="flex min-h-[38px] items-center justify-between gap-3"><dt className="text-[#827970]">Recipe</dt><dd className="text-right font-medium underline underline-offset-2">{selectedDish.ingredients.length} ingredients · deduction {selectedDish.recipeDeduction ? "on" : "off"}</dd></div>}
							</dl>
						</section>
						<section className="min-h-[420px] rounded-[10px] border border-[#e9e3dc] bg-white p-3.5">
							<div className="flex items-center justify-between"><h2 className="text-[13px] font-bold">Sales</h2><button type="button" onClick={() => { setSelectedDish(null); setActiveTab("Dishes"); onDetailChange?.("Dishes"); }} className="text-[10px] font-medium underline underline-offset-2">Menu report</button></div>
							<div className="mt-2 grid grid-cols-2 gap-2">
								<article className="min-h-[74px] rounded-[9px] bg-[#f7f4ef] p-2.5"><p className="text-[9px] text-[#766e66]">Sold today</p><p className="mt-0.5 text-[18px] font-bold leading-5">{selectedDish.soldToday ?? 0}</p><p className="mt-1 text-[9px] text-[#28734e]">↑ {Math.max(1, Math.round(((Number(selectedDish.soldToday ?? 0) - Number(selectedDish.lastThuSold ?? 0)) / Math.max(1, Number(selectedDish.lastThuSold ?? 1))) * 100))}% vs last Thu</p></article>
								<article className="min-h-[74px] rounded-[9px] bg-[#f7f4ef] p-2.5"><p className="text-[9px] text-[#766e66]">Revenue today</p><p className="mt-0.5 text-[18px] font-bold leading-5">₹{((selectedDish.soldToday ?? 0) * Number(selectedDish.price)).toLocaleString("en-IN")}</p><p className="mt-1 text-[9px] text-[#766e66]">#2 dish by quantity</p></article>
								<article className="min-h-[74px] rounded-[9px] bg-[#f7f4ef] p-2.5"><p className="text-[9px] text-[#766e66]">Last 7 days</p><p className="mt-0.5 text-[18px] font-bold leading-5">{selectedDish.last7Days ?? (selectedDish.soldToday ?? 0) * 6}</p><p className="mt-1 text-[9px] text-[#766e66]">₹{(selectedDish.last7DaysRevenue ?? (selectedDish.soldToday ?? 0) * Number(selectedDish.price) * 6).toLocaleString("en-IN")}</p></article>
								<article className="min-h-[74px] rounded-[9px] bg-[#f7f4ef] p-2.5"><p className="text-[9px] text-[#766e66]">By branch today</p><p className="mt-1 text-[10px] font-semibold leading-[15px]">{selectedDish.banjaraSold ?? Math.ceil((selectedDish.soldToday ?? 0) / 2)} Banjara Hills<br />{selectedDish.secunderabadSold ?? Math.floor((selectedDish.soldToday ?? 0) / 2)} Secunderabad</p></article>
							</div>
						</section>
					</div>
				</section>
			) : isDishFormPage ? (
				<form onSubmit={addDish} className="px-1 py-1 sm:px-2" noValidate>
					<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
						<div className={`flex min-h-9 flex-1 items-center gap-2 rounded-[7px] px-3 text-[10px] ${Number(dishDraft.price) > 0 && dishDraft.station ? "border border-[#9cccae] bg-[#e6f3eb] text-[#28734e]" : "border border-[#f2c5c1] bg-[#fce5e3] text-[#a33a32]"}`} role="status">
							<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m10 2.5-8 14h16l-8-14Z" /><path d="M10 7v4m0 2.5h.01" /></svg>
							{Number(dishDraft.price) > 0 && dishDraft.station ? <span><strong>Dish details look good.</strong> Save when it&apos;s ready.</span> : <span><strong>{[Number(dishDraft.price) > 0 ? null : "price", dishDraft.station ? null : "kitchen station"].filter(Boolean).length} fields need attention:</strong> {[Number(dishDraft.price) > 0 ? null : "price", dishDraft.station ? null : "kitchen station"].filter(Boolean).join(" and ")}.</span>}
						</div>
								{editingDish ? <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[9px] font-semibold ${isDishDirty ? "bg-[#fff1d7] text-[#805b12]" : "bg-[#e6f3eb] text-[#28734e]"}`}><span aria-hidden="true">{isDishDirty ? "●" : "✓"}</span>{isDishDirty ? "Unsaved changes" : "Saved · 18:09"}</span> : <span className="rounded-full bg-[#f1eee9] px-2.5 py-1.5 text-[9px] font-semibold text-[#625b53]">Draft · not saved</span>}
					</div>
					{editingDish && <p className="mb-3 text-[10px] text-[#766e66]">Changes reach the POS at both branches right after saving.</p>}
					<div className="grid grid-cols-[minmax(175px,0.9fr)_minmax(300px,1.55fr)_minmax(190px,0.95fr)] items-start gap-3 max-[900px]:grid-cols-[minmax(155px,0.8fr)_minmax(280px,1.4fr)] max-[700px]:grid-cols-1">
						<section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5">
							<h2 className="text-[13px] font-bold">Photo</h2>
							{editingDish && !dishPhotoRemoved ? <><div className="mt-2.5 grid min-h-[182px] place-items-center rounded-[9px] bg-[#f0e8db] text-[12px] font-medium text-[#8b7455]">{dishPhoto ? dishPhoto.name : dishDraft.name ? `[${dishDraft.name.toUpperCase()} PHOTO]` : "[DISH PHOTO]"}</div><div className="mt-2 flex items-center gap-2"><label className="cursor-pointer rounded-[6px] border border-[#e2dbd2] bg-white px-2.5 py-1.5 text-[10px] font-medium">Replace<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(event) => { setDishPhoto(event.target.files?.[0] || null); setDishPhotoRemoved(false); }} /></label><button type="button" onClick={() => { setDishPhoto(null); setDishPhotoRemoved(true); }} className="px-1.5 py-1.5 text-[10px] font-semibold text-[#a33a32]">Remove</button></div></> : <label className="mt-2.5 flex min-h-[182px] cursor-pointer flex-col items-center justify-center rounded-[9px] border border-dashed border-[#d7cec2] bg-[#fcfaf7] px-3 text-center hover:bg-[#f8f4ed]">
								{dishPhoto ? <><span className="text-[12px] font-semibold text-[#39332e]">{dishPhoto.name}</span><span className="mt-1 text-[9px] text-[#827970]">Selected image</span></> : <><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6 text-[#625b53]" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></svg><span className="mt-2 text-[11px] font-semibold">Add a photo</span><span className="mt-1 text-[9px] text-[#827970]">JPG or PNG, square works best</span></>}
								<span className="mt-2 rounded-[6px] border border-[#e2dbd2] bg-white px-2.5 py-1.5 text-[10px] font-medium">Choose file</span>
								<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(event) => setDishPhoto(event.target.files?.[0] || null)} />
							</label>}
						</section>
						<section className="rounded-[10px] border border-[#eae5de] bg-white p-4">
							<label className="block text-[10px] font-semibold">Dish name<input required maxLength={80} value={dishDraft.name} onChange={(event) => setDishDraft((current) => ({ ...current, name: event.target.value }))} className="mt-1 h-9 w-full rounded-[7px] border border-[#e3ddd5] px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
							<label className="mt-3 block text-[10px] font-semibold">Description<textarea rows={2} maxLength={240} value={dishDraft.description} onChange={(event) => setDishDraft((current) => ({ ...current, description: event.target.value }))} className="mt-1 h-[60px] w-full resize-y rounded-[7px] border border-[#e3ddd5] px-2.5 py-2 text-[11px] font-normal outline-none focus:border-[#c7470a]" /></label>
							<div className="mt-3 grid grid-cols-2 gap-2.5">
								<label className="block text-[10px] font-semibold">Category<select value={dishDraft.category} onChange={(event) => setDishDraft((current) => ({ ...current, category: event.target.value }))} className="mt-1 h-9 w-full rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]">{categories.map((category) => <option key={category.name}>{category.name}</option>)}</select></label>
								<label className="block text-[10px] font-semibold">Price (₹)<input required min="1" type="number" value={dishDraft.price} aria-invalid={!(Number(dishDraft.price) > 0)} onChange={(event) => setDishDraft((current) => ({ ...current, price: event.target.value }))} className={`mt-1 h-9 w-full rounded-[7px] border px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a] ${Number(dishDraft.price) > 0 ? "border-[#e3ddd5]" : "border-[#df867f] bg-[#fffafa]"}`} />{!(Number(dishDraft.price) > 0) && <span className="mt-1 block text-[9px] text-[#a33a32]">Enter a price.</span>}</label>
								<label className="block text-[10px] font-semibold">GST<select value={dishDraft.gst} onChange={(event) => setDishDraft((current) => ({ ...current, gst: event.target.value }))} className="mt-1 h-9 w-full rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]"><option>5% · restaurant service</option><option>0% · exempt</option><option>12%</option><option>18%</option></select></label>
								<label className="block text-[10px] font-semibold">Preparation time<select value={dishDraft.preparationTime} onChange={(event) => setDishDraft((current) => ({ ...current, preparationTime: event.target.value }))} className="mt-1 h-9 w-full rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a]"><option>5 min</option><option>10 min</option><option>15 min</option><option>18 min</option><option>20 min</option><option>30 min</option></select>{editingDish && dishDraft.preparationTime !== (editingDish.preparationTime || (editingDish.name === "Chicken Biryani" ? "20 min" : "15 min")) && <span className="mt-1 block text-[9px] font-normal text-[#827970]">Changed from {editingDish.preparationTime || (editingDish.name === "Chicken Biryani" ? "20 min" : "15 min")}</span>}</label>
								<label className="block text-[10px] font-semibold">Kitchen station<select required value={dishDraft.station} onChange={(event) => setDishDraft((current) => ({ ...current, station: event.target.value }))} aria-invalid={!dishDraft.station} className={`mt-1 h-9 w-full rounded-[7px] border bg-white px-2.5 text-[11px] font-normal outline-none focus:border-[#c7470a] ${dishDraft.station ? "border-[#e3ddd5]" : "border-[#df867f] bg-[#fffafa]"}`}><option value="">Choose a station</option><option>Main kitchen</option><option>Tandoor</option><option>Bar</option></select>{!dishDraft.station && <span className="mt-1 block text-[9px] text-[#a33a32]">Pick where this dish&apos;s KOT goes.</span>}</label>
								<fieldset><legend className="text-[10px] font-semibold">Type</legend><div className="mt-2 flex gap-3"><label className="flex items-center gap-1.5 text-[10px]"><input type="radio" name="dish-type" checked={dishDraft.type === "Veg"} onChange={() => setDishDraft((current) => ({ ...current, type: "Veg" }))} className="accent-[#c7470a]" /><span className="inline-flex h-3 w-3 items-center justify-center rounded-[2px] border border-[#68a47a]"><span className="h-1 w-1 rounded-full bg-[#529462]" /></span>Veg</label><label className="flex items-center gap-1.5 text-[10px]"><input type="radio" name="dish-type" checked={dishDraft.type === "Non-veg"} onChange={() => setDishDraft((current) => ({ ...current, type: "Non-veg" }))} className="accent-[#c7470a]" /><span className="inline-flex h-3 w-3 items-center justify-center rounded-[2px] border border-[#d36a5d]"><span className="h-1 w-1 rounded-full bg-[#c7463b]" /></span>Non-veg</label></div></fieldset>
							</div>
						</section>
						<div className="space-y-3">
							<section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5"><h2 className="text-[13px] font-bold">Availability</h2>{[["banjara", "Banjara Hills"], ["secunderabad", "Secunderabad"]].map(([key, label]) => <div key={key} className="flex min-h-[43px] items-center justify-between border-b border-[#f0ece7] last:border-0"><span className="text-[11px]">{label}</span><button type="button" role="switch" aria-checked={dishAvailability[key]} aria-label={`${label} availability`} onClick={() => setDishAvailability((current) => ({ ...current, [key]: !current[key] }))} className={`relative h-5 w-9 rounded-full transition-colors ${dishAvailability[key] ? "bg-[#28734e]" : "bg-[#d8d2c8]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${dishAvailability[key] ? "translate-x-[18px]" : "translate-x-0.5"}`} /></button></div>)}</section>
							{!editingDish && <section className="rounded-[10px] border border-[#eae5de] bg-white p-3.5"><h2 className="text-[13px] font-bold">Ingredients <span className="font-normal text-[#827970]">(optional)</span></h2><p className="mt-1 text-[10px] leading-4 text-[#766e66]">Used to deduct stock only if recipe deduction is turned on.</p>{ingredients.map((ingredient, index) => <div key={index} className="mt-2 grid grid-cols-[1fr_68px_24px] gap-1.5"><input aria-label="Ingredient name" value={ingredient.name} onChange={(event) => setIngredients((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} placeholder="Ingredient" className="h-8 min-w-0 rounded-[6px] border border-[#e3ddd5] px-2 text-[10px]" /><input aria-label="Ingredient quantity" type="number" min="0" value={ingredient.quantity} onChange={(event) => setIngredients((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} placeholder="Qty" className="h-8 w-full rounded-[6px] border border-[#e3ddd5] px-2 text-[10px]" /><button type="button" aria-label="Remove ingredient" onClick={() => setIngredients((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded text-[#766e66] hover:bg-[#f5f1eb]">×</button></div>)}<button type="button" onClick={() => setIngredients((current) => [...current, { name: "", quantity: "" }])} className="mt-2 h-8 rounded-[6px] border border-[#e3ddd5] px-2.5 text-[10px] font-semibold hover:bg-[#f8f5f1]">Add ingredients</button></section>}
							{dishLoadError && <p role="alert" className="rounded-[7px] border border-[#f2c5c1] bg-[#fff7f6] px-2.5 py-2 text-[10px] leading-4 text-[#a33a32]">{dishLoadError}</p>}
							<div className="flex gap-2">{editingDish ? <><button type="button" onClick={closeDishForm} className="h-9 flex-1 rounded-[7px] border border-[#e3ddd5] bg-white text-[10px] font-semibold hover:bg-[#f8f5f1]">Done</button><button type="submit" disabled={isSavingDish || !isDishDirty} className="h-9 flex-1 rounded-[7px] bg-[#c7470a] text-[10px] font-semibold text-white hover:bg-[#b53f08] disabled:cursor-not-allowed disabled:opacity-60">{isSavingDish ? "Saving…" : "Save changes"}</button></> : <><button type="button" onClick={closeDishForm} className="h-9 flex-1 rounded-[7px] border border-[#e3ddd5] bg-white text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" disabled={isSavingDish} className="h-9 flex-1 rounded-[7px] bg-[#c7470a] text-[10px] font-semibold text-white hover:bg-[#b53f08] disabled:cursor-wait disabled:opacity-60">{isSavingDish ? "Saving…" : "Save dish"}</button></>}</div>
						</div>
					</div>
				</form>
			) : <>
			{!selectedCategory && activeTab === "Categories" && <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2"><label htmlFor="menu-select" className="text-[10px] font-semibold text-[#625b53]">Menu</label><select id="menu-select" value={selectedMenuId} onChange={(event) => { const menuId = event.target.value; setSelectedMenuId(menuId); setCategories(readCachedCategories(menuId)); setIsLoadingCategories(Boolean(menuId)); if (menuId) localStorage.setItem(SELECTED_MENU_STORAGE_KEY, menuId); else localStorage.removeItem(SELECTED_MENU_STORAGE_KEY); }} disabled={menusLoading || menus.length === 0} className="h-8 min-w-[170px] rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[10px] disabled:opacity-60">{menus.length === 0 ? <option value="">{menusLoading ? "Loading menus…" : "No menus"}</option> : menus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}</select><button type="button" onClick={loadMenus} aria-label="Refresh menus" title="Refresh menus" className="grid h-8 w-8 place-items-center rounded-[7px] border border-[#e3ddd5] bg-white text-[12px] hover:bg-[#f8f5f1]">↻</button></div>
			</div>}
			{menuLoadError && activeTab === "Categories" && <p role="alert" className="mb-2 text-[10px] text-[#a33a32]">{menuLoadError}</p>}
			{categoryLoadError && activeTab === "Categories" && <p role="alert" className="mb-2 text-[10px] text-[#a33a32]">{categoryLoadError}</p>}
			{!selectedCategory && <div className="flex flex-wrap items-center gap-2 border-b border-[#e7e0d7] text-[11px] text-[#695f59]" role="tablist" aria-label="Menu sections">
				{tabs.map((tab) => (
					<button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => { setActiveTab(tab); if (tab === "Categories" && selectedMenuId) setIsLoadingCategories(true); onDetailChange?.(tab); }} className={`relative h-9 px-2 font-medium ${activeTab === tab ? "border-b-2 border-[#c7470a] text-[#1f1c1a]" : "hover:text-[#1f1c1a]"}`}>
						{tab}
					</button>
				))}
			</div>}

			{selectedCategory ? (
				<section className="pt-3" aria-label={`${selectedCategory.name} category details`}>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex flex-wrap items-center gap-2 text-[11px] text-[#766e66]">
							<button type="button" onClick={() => { setSelectedCategory(null); onDetailChange?.(null); }} className="font-medium text-[#514c46] hover:text-[#c7470a]">Categories</button>
							<span aria-hidden="true">/</span><span className="font-semibold text-[#201e1b]">{selectedCategory.name}</span>
							<span className={`ml-1 rounded-full border px-2 py-1 text-[9px] font-semibold ${selectedCategory.status === "Active" ? "border-[#9dc9ad] bg-[#e6f3eb] text-[#28734e]" : "border-[#d8d0c8] bg-[#f1eee9] text-[#706962]"}`}>{selectedCategory.status}</span>
							<span>{selectedCategory.dishes} dishes · first on the POS · stations: {selectedCategory.stations}</span>
						</div>
						<div className="flex gap-2"><button type="button" onClick={() => openForm(selectedCategory)} className="h-9 rounded-[7px] border border-[#e0d9d1] bg-white px-3 text-[11px] font-semibold hover:bg-[#f8f5f1]">Edit category</button><button type="button" onClick={() => openAddDishPage(selectedCategory.name)} className="h-9 rounded-[7px] bg-[#c7470a] px-3 text-[11px] font-semibold text-white hover:bg-[#b53f08]">Add dish</button></div>
					</div>
					<div className="mt-3 grid grid-cols-4 gap-2.5 max-[760px]:grid-cols-2 max-[420px]:grid-cols-1">
						{[["Sold today", soldToday], ["Revenue today", `₹${revenueToday.toLocaleString("en-IN")}`], ["Available now", `${availableNow} of ${categoryDishes.length}`], ["Price range", priceRange]].map(([label, value]) => <article key={label} className="min-h-[64px] rounded-[9px] border border-[#e9e3dc] bg-white px-3.5 py-2.5"><h2 className="text-[10px] text-[#766e66]">{label}</h2><p className="mt-0.5 text-[18px] font-bold leading-5 text-[#201e1b]">{value}</p></article>)}
					</div>
					<div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
						<table className="w-full min-w-[820px] border-collapse text-left">
							<thead className="border-b border-[#eee9e2] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7c7269]"><tr>{["Dish", "Price", "Type", "Station", "Banjara Hills", "Secunderabad", "Sold today"].map((heading) => <th key={heading} className={`px-3 py-2.5 ${heading === "Sold today" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
							<tbody className="divide-y divide-[#eee9e2]">{categoryDishes.map((dish) => <tr key={dish.name} className="h-[38px] hover:bg-[#fffdfa]"><td className="px-3 py-2 text-[11px] font-semibold text-[#292522]">{dish.name}</td><td className="px-3 py-2 text-[11px]">₹{dish.price}</td><td className="px-3 py-2 text-[10px]"><span className={`mr-1 inline-block h-2.5 w-2.5 rounded-[2px] border ${dish.type === "Veg" ? "border-[#68a47a]" : "border-[#d36a5d]"}`}><span className={`m-[2px] block h-1 w-1 rounded-full ${dish.type === "Veg" ? "bg-[#529462]" : "bg-[#c7463b]"}`} /></span>{dish.type}</td><td className="px-3 py-2 text-[10px]">{dish.station}</td><td className="px-3 py-2"><span className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${dish.banjara === "Available" ? "border-[#8bc6a1] bg-[#e6f3eb] text-[#28734e]" : "border-[#e59289] bg-[#fce8e6] text-[#aa342c]"}`}>{dish.banjara}</span></td><td className="px-3 py-2"><span className="rounded-full border border-[#8bc6a1] bg-[#e6f3eb] px-2 py-1 text-[9px] font-semibold text-[#28734e]">{dish.secunderabad}</span></td><td className="px-3 py-2 text-right text-[10px]">{dish.soldToday}</td></tr>)}</tbody>
						</table>
					</div>
				</section>
			) : activeTab === "Availability" ? (
				<section className="pt-3" aria-label="Dish availability">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="inline-flex rounded-[8px] bg-[#ece7dd] p-0.5" role="tablist" aria-label="Branch availability">
							{[["banjara", "Banjara Hills"], ["secunderabad", "Secunderabad"]].map(([branch, label]) => <button key={branch} type="button" role="tab" aria-selected={availabilityBranch === branch} onClick={() => setAvailabilityBranch(branch)} className={`h-8 rounded-[6px] px-3 text-[10px] font-medium ${availabilityBranch === branch ? "bg-white text-[#292522] shadow-sm" : "text-[#625b53] hover:text-[#292522]"}`}>{label}</button>)}
						</div>
						<div className="flex flex-wrap items-center gap-1.5">
							<button type="button" aria-pressed={availabilityFilter === "all"} onClick={() => setAvailabilityFilter("all")} className={`h-8 rounded-full border px-3 text-[10px] font-semibold ${availabilityFilter === "all" ? "border-[#e3ddd5] bg-white text-[#292522]" : "border-transparent text-[#625b53] hover:bg-white"}`}>Show: all 34</button>
							<button type="button" aria-pressed={availabilityFilter === "notAvailable"} onClick={() => setAvailabilityFilter("notAvailable")} className={`h-8 rounded-full px-3 text-[10px] font-semibold ${availabilityFilter === "notAvailable" ? "bg-[#201e1b] text-white" : "border border-[#e3ddd5] bg-white text-[#514c46]"}`}>Not available {availabilityRows.filter((dish) => dish[availabilityBranch] !== "Available").length}</button>
						</div>
						<div className="flex flex-wrap items-center gap-1.5 text-[9px] font-semibold">
							<span className="rounded-full border border-[#8bc6a1] bg-[#e6f3eb] px-2 py-1 text-[#28734e]">Available</span><span className="rounded-full border border-[#e59289] bg-[#fce8e6] px-2 py-1 text-[#aa342c]">Sold out</span><span className="rounded-full border border-[#e5be67] bg-[#fff4d9] px-2 py-1 text-[#805b12]">Temporarily unavailable</span>
						</div>
					</div>
					<div className="mt-3 flex items-center gap-2 rounded-[8px] border border-[#d8e5f3] bg-[#e9f2fb] px-3 py-2.5 text-[10px] leading-4 text-[#37638f]">
						<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.6"><circle cx="10" cy="10" r="7.5"/><path d="M10 9v4m0-7h.01"/></svg>
						<span>Waiters see changes on the POS straight away. Sold out resets at closing time; temporarily unavailable stays until you change it.</span>
					</div>
					<div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
						<table className="w-full min-w-[820px] border-collapse text-left">
							<thead className="border-b border-[#eee9e2] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7c7269]"><tr><th className="px-3 py-2.5">Dish</th><th className="px-3 py-2.5">Category</th><th className="px-3 py-2.5">Status at {availabilityBranch === "banjara" ? "Banjara Hills" : "Secunderabad"}</th><th className="px-3 py-2.5">Note</th></tr></thead>
							<tbody className="divide-y divide-[#eee9e2]">{availabilityRows.filter((dish) => availabilityFilter === "all" || dish[availabilityBranch] !== "Available").map((dish) => {
								const status = dish[availabilityBranch] === "Unavailable" ? "Temporarily unavailable" : dish[availabilityBranch] || "Available";
								const statusOptions = ["Available", "Sold out", "Temporarily unavailable"];
								return <tr key={`${dish.category}-${dish.name}`} className="min-h-[52px] hover:bg-[#fffdfa]"><td className="px-3 py-2.5 text-[10px] font-semibold text-[#292522]">{dish.name}</td><td className="px-3 py-2.5 text-[10px] text-[#514c46]">{dish.category}</td><td className="px-3 py-2.5"><div className="inline-flex flex-wrap rounded-[8px] bg-[#ece7dd] p-0.5">{statusOptions.map((option) => <button key={option} type="button" aria-pressed={status === option} onClick={() => updateBranchAvailability(dish, option === "Temporarily unavailable" ? "Temporarily unavailable" : option)} className={`h-7 rounded-[6px] px-2.5 text-[9px] font-medium ${status === option ? "bg-white text-[#292522] shadow-sm" : "text-[#625b53] hover:text-[#292522]"}`}>{option}</button>)}</div></td><td className="px-3 py-2.5 text-[9px] text-[#827970]">{dish.availabilityNotes?.[availabilityBranch] || ""}</td></tr>;
							})}</tbody>
						</table>
						<div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee9e2] px-3 py-2.5 text-[10px] text-[#7a726d]"><span>{availabilityRows.filter((dish) => availabilityFilter === "all" || dish[availabilityBranch] !== "Available").length} of {categories.reduce((total, category) => total + Number(category.dishes), 0)} dishes shown</span><button type="button" onClick={markAllAvailable} className="h-8 rounded-[7px] border border-[#e3ddd5] bg-white px-3 text-[10px] font-semibold text-[#39332e] hover:bg-[#f8f5f1]">Mark all available</button></div>
					</div>
				</section>
			) : activeTab === "Dishes" ? (
				<section className="pt-3" aria-label="Dishes">
					<div className="flex flex-wrap items-center justify-between gap-2.5">
						<div className="flex flex-wrap items-center gap-1.5">
							{[["category", "Category"], ["type", "Type"], ["station", "Station"], ["availability", "Availability"], ["status", "Status"]].map(([key, label]) => {
								const options = key === "category" ? ["All", ...categories.map((category) => category.name)] : key === "type" ? ["All", "Veg", "Non-veg"] : key === "station" ? ["All", "Main kitchen", "Tandoor", "Bar"] : key === "availability" ? ["All", "Available", "Unavailable", "Sold out"] : ["Active", "Inactive", "All"];
								return <label key={key} className={`flex h-8 items-center rounded-full border px-2.5 text-[10px] font-medium ${key === "category" && dishFilters.category === "All" ? "border-[#201e1b] bg-[#201e1b] text-white" : "border-[#e3ddd5] bg-white text-[#514c46]"}`}><span className="sr-only">{label}</span><span className="mr-1">{label}:</span><select aria-label={`${label} filter`} value={dishFilters[key]} onChange={(event) => setDishFilters((current) => ({ ...current, [key]: event.target.value }))} className="max-w-[120px] cursor-pointer appearance-none bg-transparent pr-1 outline-none"><option value="All">All</option>{options.filter((option) => option !== "All").map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
							})}
						</div>
						<div className="flex min-w-0 flex-1 justify-end gap-2 max-[700px]:w-full max-[700px]:flex-none">
							<label className="flex h-8 min-w-[150px] max-w-[240px] flex-1 items-center gap-2 rounded-[7px] border border-[#e3ddd5] bg-white px-2.5 text-[#827970] max-[700px]:max-w-none"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 shrink-0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" /></svg><input value={dishSearch} onChange={(event) => setDishSearch(event.target.value)} placeholder="Search dishes" className="min-w-0 flex-1 text-[10px] text-[#292522] outline-none placeholder:text-[#827970]" /></label>
							<button type="button" onClick={() => openAddDishPage(categories.find((category) => category.name === "Main Course")?.name || categories[0]?.name)} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[7px] bg-[#c7470a] px-3 text-[10px] font-semibold text-white hover:bg-[#b53f08]"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>Add dish</button>
						</div>
					</div>
					{selectedDishNames.length > 0 && <div className="mt-2 flex items-center justify-between rounded-[7px] bg-[#f5f1eb] px-3 py-2 text-[10px]"><span>{selectedDishNames.length} dishes selected</span><button type="button" onClick={() => setSelectedDishNames([])} className="font-semibold text-[#6c3420]">Clear selection</button></div>}
					<div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
						<table className="w-full min-w-[940px] border-collapse text-left">
							<thead className="border-b border-[#eee9e2] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.04em] text-[#7c7269]"><tr><th className="w-10 px-2.5 py-2"><input aria-label="Select all visible dishes" type="checkbox" checked={visibleDishes.length > 0 && visibleDishes.every((dish) => selectedDishNames.includes(dish.name))} onChange={(event) => setSelectedDishNames(event.target.checked ? [...new Set([...selectedDishNames, ...visibleDishes.map((dish) => dish.name)])] : selectedDishNames.filter((name) => !visibleDishes.some((dish) => dish.name === name)))} className="h-3.5 w-3.5 accent-[#c7470a]" /></th><th className="px-2.5 py-2">Dish</th><th className="px-2.5 py-2">Category</th><th className="px-2.5 py-2 text-right">Price</th><th className="px-2.5 py-2">Type</th><th className="px-2.5 py-2">Station</th><th className="px-2.5 py-2">Availability</th><th className="px-2.5 py-2">Status</th><th className="px-2.5 py-2 text-right">Actions</th></tr></thead>
							<tbody className="divide-y divide-[#eee9e2]">{visibleDishes.map((dish, index) => {
								const availabilityText = dish.banjara === "Sold out" ? "Sold out · Banjara Hills" : dish.banjara === "Unavailable" ? "Unavailable · Banjara Hills" : dish.secunderabad === "Unavailable" ? "Unavailable · Secunderabad" : "Available";
								const availabilityTone = availabilityText === "Available" ? "border-[#8bc6a1] bg-[#e6f3eb] text-[#28734e]" : availabilityText.startsWith("Sold out") ? "border-[#e59289] bg-[#fce8e6] text-[#aa342c]" : "border-[#e5be67] bg-[#fff4d9] text-[#805b12]";
								const category = categories.find((item) => item.name === dish.category);
								return <tr key={`${dish.category}-${dish.name}`} className="h-[46px] hover:bg-[#fffdfa]"><td className="px-2.5 py-2"><input aria-label={`Select ${dish.name}`} type="checkbox" checked={selectedDishNames.includes(dish.name)} onChange={(event) => setSelectedDishNames((current) => event.target.checked ? [...current, dish.name] : current.filter((name) => name !== dish.name))} className="h-3.5 w-3.5 accent-[#c7470a]" /></td><td className="px-2.5 py-2"><div className="flex items-center gap-2"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-[7px] bg-[#f1e9dc] text-[13px] text-[#9a805c]">◉</span><span className="text-[10px] font-semibold text-[#292522]">{dish.name}</span></div></td><td className="px-2.5 py-2 text-[10px]">{dish.category}</td><td className="px-2.5 py-2 text-right text-[10px]">₹{dish.price}</td><td className="px-2.5 py-2 text-[10px]"><span className={`mr-1 inline-flex h-3 w-3 items-center justify-center rounded-[2px] border ${dish.type === "Veg" ? "border-[#68a47a]" : "border-[#d36a5d]"}`}><span className={`h-1 w-1 rounded-full ${dish.type === "Veg" ? "bg-[#529462]" : "bg-[#c7463b]"}`} /></span>{dish.type}</td><td className="px-2.5 py-2 text-[10px]">{dish.station}</td><td className="px-2.5 py-2"><span className={`whitespace-nowrap rounded-full border px-2 py-1 text-[9px] font-semibold ${availabilityTone}`}>{availabilityText}</span></td><td className="px-2.5 py-2"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${category?.status === "Inactive" ? "bg-[#f1eee9] text-[#706962]" : "bg-[#f1eee9] text-[#625b53]"}`}>{category?.status || "Active"}</span></td><td className="px-2.5 py-2"><div className="flex justify-end gap-1"><button type="button" onClick={() => openEditDishPage(dish, category)} className="h-7 rounded-[6px] border border-[#e3ddd5] px-2.5 text-[10px] font-semibold hover:bg-[#f8f5f1]">Edit</button><div className="relative"><button type="button" aria-label={`More actions for ${dish.name}`} aria-expanded={dishActionMenu === dish.name} onClick={() => setDishActionMenu((current) => current === dish.name ? null : dish.name)} className="grid h-7 w-7 place-items-center rounded-[6px] border border-[#e3ddd5] text-[13px] hover:bg-[#f8f5f1]">···</button>{dishActionMenu === dish.name && <div className={`absolute right-0 z-20 w-40 rounded-[7px] border border-[#e3ddd5] bg-white p-1 shadow-lg ${index > visibleDishes.length - 3 ? "bottom-8" : "top-8"}`}><button type="button" onClick={() => { setDishesByCategory((current) => { const rows = current[dish.category] || menuDishSeed.filter((item) => item.category === dish.category); return { ...current, [dish.category]: rows.map((item) => item.name === dish.name ? { ...item, banjara: item.banjara === "Available" ? "Sold out" : "Available" } : item) }; }); setDishActionMenu(null); }} className="w-full rounded px-2 py-1.5 text-left text-[10px] hover:bg-[#f5f1eb]">{dish.banjara === "Available" ? "Mark sold out" : "Mark available"}</button><button type="button" onClick={() => { setRemovalTarget(dish); setRemovalChoice("deactivate"); setDishActionMenu(null); }} className="w-full rounded px-2 py-1.5 text-left text-[10px] text-[#a33a32] hover:bg-[#fff7f6]">Remove from menu</button></div>}</div></div></td></tr>;
							})}{visibleDishes.length === 0 && <tr><td colSpan="9" className="px-4 py-10 text-center text-[11px] text-[#766e66]">No dishes match these filters.</td></tr>}</tbody>
						</table>
					</div>
				</section>
			) : activeTab === "Categories" ? (
				<>
					<div className="mt-3 flex flex-wrap items-center justify-between gap-3">
						<p className="text-[11px] text-[#7b7169]">Drag to change the order dishes appear on the POS.</p>
						<button type="button" onClick={startCategoryCreation} title="Create a category in the selected menu" className="inline-flex h-9 items-center gap-2 rounded-[7px] bg-[#c7470a] px-3 text-[11px] font-semibold text-white hover:bg-[#b53f08]">
							<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 4v12M4 10h12" /></svg>
							Create category
						</button>
					</div>

					<div className="mt-3 overflow-x-auto rounded-[10px] border border-[#e5dfd8] bg-white">
						<table className="w-full min-w-[760px] border-collapse text-left">
							<thead className="border-b border-[#e7e0d7] bg-[#faf8f5] text-[9px] font-semibold uppercase tracking-[0.05em] text-[#7c7269]">
								<tr>
									<th className="w-10 px-3 py-3" aria-label="Reorder" />
									<th className="px-3 py-3">Category</th>
									<th className="px-3 py-3 text-center">Dishes</th>
									<th className="px-3 py-3 text-center">Available now</th>
									<th className="px-3 py-3">Stations</th>
									<th className="px-3 py-3">Status</th>
									<th className="px-3 py-3 text-right">Actions</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#eee9e2]">
								{isLoadingCategories && categories.length === 0 ? (
									<tr><td colSpan="7" role="status" className="px-3 py-8 text-center text-[11px] text-[#766e66]">Loading categories…</td></tr>
								) : categories.length === 0 ? (
									<tr><td colSpan="7" className="px-3 py-8 text-center text-[11px] text-[#766e66]">No categories are saved for this menu yet. Select Create category to add one.</td></tr>
								) : categories.map((category, index) => (
									<tr key={`${category.name}-${index}`} draggable onDragStart={() => setDraggedIndex(index)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (draggedIndex !== null) moveCategory(draggedIndex, index); setDraggedIndex(null); }} onDragEnd={() => setDraggedIndex(null)} className={`h-[47px] transition-colors ${index % 2 === 0 ? "bg-white" : "bg-[#fdfbf8]"} ${draggedIndex === index ? "opacity-50" : "hover:bg-[#fffdfa]"}`}>
										<td className="px-3 py-2 text-center text-[14px] text-[#8b8178]" aria-label={`Reorder ${category.name}`}><span aria-hidden="true" className="cursor-grab">&#8942;&#8942;</span></td>
										<td className="px-3 py-2 text-[12px] font-semibold text-[#1e1b1a]">{category.name}</td>
										<td className="px-3 py-2 text-center text-[12px] text-[#4d4742]">{category.dishes}</td>
										<td className="px-3 py-2 text-center text-[12px] text-[#4d4742]">{category.available}</td>
										<td className="px-3 py-2 text-[11px] text-[#5d5651]">{category.stations}</td>
										<td className="px-3 py-2"><span className={`inline-flex rounded-full border px-2 py-1 text-[9px] font-semibold ${category.status === "Active" ? "border-[#9dc9ad] bg-[#e6f3eb] text-[#28734e]" : "border-[#d8d0c8] bg-[#f1eee9] text-[#706962]"}`}>{category.status}</span></td>
										<td className="px-3 py-2"><div className="flex justify-end gap-1.5">
											<button type="button" onClick={() => { setSelectedCategory(category); onDetailChange?.(category); }} className="h-7 min-w-[48px] rounded-[6px] border border-[#d8d2cd] bg-white px-2 text-[10px] font-medium text-[#3f3a36] hover:bg-[#f8f5f1]">View</button>
											<button type="button" onClick={() => openForm(category)} className="h-7 min-w-[48px] rounded-[6px] border border-[#d8d2cd] bg-white px-2 text-[10px] font-medium text-[#3f3a36] hover:bg-[#f8f5f1]">Edit</button>
											<button type="button" onClick={() => { setCategoryLoadError(""); setCategoryDeleteTarget(category); }} disabled={!category.id && !category._id && !category.categoryId} className="h-7 min-w-[54px] rounded-[6px] border border-[#f2c4c0] bg-white px-2 text-[10px] font-medium text-[#a33a32] hover:bg-[#fff7f6] disabled:cursor-not-allowed disabled:opacity-50">Delete</button>
										</div></td>
									</tr>
								))}
							</tbody>
						</table>
						<div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee9e2] px-3 py-2.5 text-[10px] text-[#7a726d]">
							<span>{isLoadingCategories && categories.length === 0 ? "Loading categories…" : `${activeCount} active categories · ${dishCount} dishes`}</span>
							<span>Available now counts both branches</span>
						</div>
					</div>
				</>
			) : (
				<div className="mt-4 rounded-[8px] border border-[#e5dfd8] bg-white px-4 py-6">
					<h2 className="text-[14px] font-semibold text-[#1e1b1a]">{activeTab}</h2>
					<p className="mt-1 text-[11px] text-[#766e66]">This menu section is not available yet.</p>
				</div>
			)}
			</>}

			{dialog?.type === "view" && (
				<div className="fixed inset-0 z-50 grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setDialog(null)}>
					<section role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" className="w-full max-w-[420px] rounded-[10px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_50px_rgba(30,27,24,0.22)]">
							<>
								<div className="flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase text-[#827970]">Category</p><h2 id="category-dialog-title" className="mt-1 text-[18px] font-bold">{dialog.category.name}</h2></div><button type="button" aria-label="Close" onClick={() => setDialog(null)} className="grid h-8 w-8 place-items-center rounded-[6px] text-[18px] text-[#766e66] hover:bg-[#f4f1eb]">×</button></div>
								<dl className="mt-5 divide-y divide-[#eee9e2] text-[12px]">
									{[['Dishes', dialog.category.dishes], ['Available now', dialog.category.available], ['Kitchen stations', dialog.category.stations], ['Status', dialog.category.status]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-3"><dt className="text-[#766e66]">{label}</dt><dd className="text-right font-medium text-[#292522]">{value}</dd></div>)}
								</dl>
								<div className="mt-4 flex justify-end"><button type="button" onClick={() => setDialog(null)} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[11px] font-semibold hover:bg-[#f8f5f1]">Close</button></div>
							</>
					</section>
				</div>
			)}

			{dialog && dialog.type !== "view" && (
				<div className="fixed inset-0 z-[100] bg-[#171817]/40" onMouseDown={(event) => event.target === event.currentTarget && setDialog(null)}>
					<section role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" className="absolute inset-y-0 right-0 flex w-full max-w-[410px] flex-col border-l border-[#e5dfd8] bg-white shadow-[-12px_0_32px_rgba(30,27,24,0.12)]">
						<form onSubmit={saveCategory} className="flex min-h-0 flex-1 flex-col">
							<header className="flex min-h-[68px] items-center justify-between border-b border-[#eee9e2] px-5">
								<div><h2 id="category-dialog-title" className="text-[17px] font-bold leading-5">{dialog.type === "edit" ? `Edit ${dialog.category.name}` : "Add category"}</h2><p className="mt-0.5 text-[10px] text-[#827970]">{dialog.type === "edit" ? `${dialog.category.dishes} dishes · ${draft.isActive ? "active" : "inactive"}` : `${menus.find((menu) => String(menu.id) === String(selectedMenuId))?.name || "Category details"} · Shared by both branches`}</p></div>
								<button type="button" aria-label="Close" onClick={() => setDialog(null)} className="grid h-9 w-9 place-items-center rounded-[7px] border border-[#e5dfd8] text-[17px] text-[#514c46] hover:bg-[#f8f5f1]">×</button>
							</header>
							<div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
								<div className="space-y-3.5">
									<label className="block text-[11px] font-semibold">Category name<input autoFocus required maxLength={60} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Small plates" className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]" /></label>
									<label className="block text-[11px] font-semibold">Description{dialog.type === "add" && <span className="font-normal text-[#827970]"> (optional)</span>}<textarea maxLength={240} rows={3} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Add a short description" className="mt-1.5 min-h-[72px] w-full resize-y rounded-[7px] border border-[#d8d2cd] px-3 py-2 text-[12px] font-normal outline-none focus:border-[#c7470a]" /></label>
									<label className="block text-[11px] font-semibold">Show on the POS after<select value={draft.position} onChange={(event) => setDraft((current) => ({ ...current, position: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]"><option value="">— First —</option>{categories.filter((category) => category !== dialog.category).map((category) => <option key={category.name} value={category.name}>{category.name}</option>)}</select></label>
									<div><label className="block text-[11px] font-semibold">Default kitchen station<select value={draft.station} onChange={(event) => setDraft((current) => ({ ...current, station: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]"><option value="">No default station</option><option>Main kitchen</option><option>Tandoor</option><option>Bar</option></select></label><p className="mt-1.5 text-[9px] leading-4 text-[#827970]">New dishes in this category go to this station unless you change them.</p></div>
									{dialog.type === "add" && <div className="flex items-center justify-between border-t border-[#eee9e2] pt-3"><div><p className="text-[11px] font-semibold">Active</p><p className="text-[9px] text-[#827970]">Visible on the POS once it has dishes</p></div><button type="button" role="switch" aria-checked={draft.isActive} aria-label="Active" onClick={() => setDraft((current) => ({ ...current, isActive: !current.isActive }))} className={`relative h-5 w-9 rounded-full transition-colors ${draft.isActive ? "bg-[#28734e]" : "bg-[#d8d2c8]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${draft.isActive ? "translate-x-[18px]" : "translate-x-0.5"}`} /></button></div>}
								</div>
								{dialog.type === "edit" && <section className={`mt-auto rounded-[9px] border p-3 ${draft.isActive ? "border-[#f2c4c0]" : "border-[#b9d8c5]"}`} aria-label="Category visibility"><h3 className={`text-[11px] font-bold ${draft.isActive ? "text-[#a33a32]" : "text-[#28734e]"}`}>{draft.isActive ? "Deactivate category" : "Category inactive"}</h3><p className="mt-1 text-[10px] leading-[17px] text-[#766e66]">{draft.isActive ? `Hides ${dialog.category.name} and its ${dialog.category.dishes} dishes from the POS at both branches. Sales history stays.` : `${dialog.category.name} and its dishes will remain hidden from the POS at both branches.`}</p><button type="button" disabled={isSavingCategory} onClick={async () => { if (draft.isActive) setShowDeactivateConfirm(true); else if (await updateCategoryStatus(dialog.category, true)) { setDraft((current) => ({ ...current, isActive: true })); setDialog(null); } }} className={`mt-2 h-8 rounded-[6px] border px-2.5 text-[10px] font-semibold disabled:opacity-50 ${draft.isActive ? "border-[#f2c4c0] text-[#a33a32] hover:bg-[#fff7f6]" : "border-[#b9d8c5] text-[#28734e] hover:bg-[#f4fbf6]"}`}>{draft.isActive ? `Deactivate ${dialog.category.name}...` : `Activate ${dialog.category.name}`}</button></section>}
							</div>
							{categoryLoadError && <p role="alert" className="px-5 pb-2 text-[10px] text-[#a33a32]">{categoryLoadError}</p>}
							<footer className="flex min-h-[62px] items-center justify-between border-t border-[#eee9e2] px-5">
								<span className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${dialog.type === "edit" ? "bg-[#fff1d7] text-[#805b12]" : "bg-[#f1eee9] text-[#625b53]"}`}>{dialog.type === "edit" ? "Editing · unsaved changes" : draft.isActive ? "Active" : "Draft"}</span>
								<div className="flex gap-2"><button type="button" onClick={() => setDialog(null)} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[11px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" disabled={isSavingCategory || menusLoading} className="h-9 rounded-[7px] bg-[#c7470a] px-4 text-[11px] font-semibold text-white hover:bg-[#b53f08] disabled:cursor-wait disabled:opacity-60">{isSavingCategory ? "Saving…" : dialog.type === "edit" ? "Save changes" : "Add category"}</button></div>
							</footer>
						</form>
					</section>
				</div>
			)}

			{categoryDeleteTarget && (
				<div className="fixed inset-0 z-[120] grid place-items-center bg-[#102a43]/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && !isDeletingCategory && setCategoryDeleteTarget(null)}>
					<section role="alertdialog" aria-modal="true" aria-labelledby="delete-category-title" aria-describedby="delete-category-description" className="w-full max-w-[390px] rounded-[10px] border border-[#dce4e9] bg-white p-5 shadow-[0_18px_48px_rgba(16,42,67,0.2)]">
						<h2 id="delete-category-title" className="text-[15px] font-bold text-[#17212b]">Delete {categoryDeleteTarget.name}?</h2>
						<p id="delete-category-description" className="mt-2 text-[11px] leading-5 text-[#526271]">This permanently deletes the category. The backend may reject deletion if menu items still depend on it.</p>
						{categoryLoadError && <p role="alert" className="mt-3 rounded-[7px] bg-[#fff1ef] px-3 py-2 text-[10px] leading-4 text-[#a33a32]">{categoryLoadError}</p>}
						<div className="mt-5 flex justify-end gap-2">
							<button type="button" disabled={isDeletingCategory} onClick={() => setCategoryDeleteTarget(null)} className="h-9 rounded-[6px] border border-[#dce4e9] px-3.5 text-[10px] font-semibold text-[#17212b] hover:bg-[#f4f7f9] disabled:opacity-60">Cancel</button>
							<button type="button" disabled={isDeletingCategory} onClick={deleteCategory} className="h-9 rounded-[6px] bg-[#b9271f] px-3.5 text-[10px] font-semibold text-white hover:bg-[#a9211a] disabled:cursor-wait disabled:opacity-60">{isDeletingCategory ? "Deleting…" : "Delete category"}</button>
						</div>
					</section>
				</div>
			)}

			{showAddDish && editingDish && selectedCategory && (
				<div className="fixed inset-0 z-50 grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setShowAddDish(false)}>
					<form onSubmit={addDish} className="w-full max-w-[420px] rounded-[10px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_50px_rgba(30,27,24,0.22)]">
						<div className="flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase text-[#827970]">{selectedCategory?.name || "Menu"}</p><h2 className="mt-1 text-[18px] font-bold">{editingDish ? "Edit dish" : "Add dish"}</h2></div><button type="button" aria-label="Close" onClick={() => { setShowAddDish(false); setEditingDish(null); }} className="grid h-8 w-8 place-items-center rounded-[6px] text-[18px] text-[#766e66] hover:bg-[#f4f1eb]">×</button></div>
						{!selectedCategory && <label className="mt-4 block text-[11px] font-semibold">Category<select required value={dishDraft.category} onChange={(event) => { const category = categories.find((item) => item.name === event.target.value); setDishDraft((current) => ({ ...current, category: event.target.value, station: category?.stations?.split(" · ")[0] || "Main kitchen" })); }} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]">{categories.map((category) => <option key={category.name}>{category.name}</option>)}</select></label>}
						<label className="mt-5 block text-[11px] font-semibold">Dish name<input required maxLength={80} value={dishDraft.name} onChange={(event) => setDishDraft((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]" /></label>
						<div className="mt-3 grid grid-cols-2 gap-3"><label className="block text-[11px] font-semibold">Price<input required min="1" type="number" value={dishDraft.price} onChange={(event) => setDishDraft((current) => ({ ...current, price: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]" /></label><label className="block text-[11px] font-semibold">Type<select value={dishDraft.type} onChange={(event) => setDishDraft((current) => ({ ...current, type: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]"><option>Veg</option><option>Non-veg</option></select></label></div>
						<label className="mt-3 block text-[11px] font-semibold">Kitchen station<select value={dishDraft.station} onChange={(event) => setDishDraft((current) => ({ ...current, station: event.target.value }))} className="mt-1.5 h-9 w-full rounded-[7px] border border-[#d8d2cd] bg-white px-3 text-[12px] font-normal outline-none focus:border-[#c7470a]"><option>Main kitchen</option><option>Tandoor</option><option>Bar</option></select></label>
						<div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => { setShowAddDish(false); setEditingDish(null); }} className="h-9 rounded-[7px] border border-[#d8d2cd] px-4 text-[11px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="submit" className="h-9 rounded-[7px] bg-[#c7470a] px-4 text-[11px] font-semibold text-white hover:bg-[#b53f08]">{editingDish ? "Save changes" : "Add dish"}</button></div>
					</form>
				</div>
			)}

			{showDeactivateConfirm && dialog?.type === "edit" && (
				<div className="fixed inset-0 z-[60] grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setShowDeactivateConfirm(false)}>
					<section role="alertdialog" aria-modal="true" aria-labelledby="deactivate-title" aria-describedby="deactivate-description" className="w-full max-w-[394px] rounded-[11px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_50px_rgba(30,27,24,0.24)]">
						<h2 id="deactivate-title" className="text-[16px] font-bold text-[#211e1b]">Deactivate {dialog.category.name}?</h2>
						<p id="deactivate-description" className="mt-3 text-[11px] leading-[18px] text-[#38332f]">
							{dialog.category.dishNames?.length ? <>{dialog.category.dishNames.join(", ")} will disappear from the POS at Banjara Hills and Secunderabad. Past bills and reports keep them.</> : <>{dialog.category.dishes} dishes in {dialog.category.name} will disappear from the POS at both branches. Past bills and reports keep them.</>}
						</p>
						<div className="mt-3 flex gap-2 rounded-[8px] bg-[#f5f1eb] px-3 py-2.5 text-[10px] leading-[16px] text-[#625b53]">
							<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.6"><circle cx="10" cy="10" r="7.5" /><path d="M10 9v4m0-7h.01" /></svg>
							<span>Categories that have dishes can&apos;t be deleted. Move or deactivate the dishes first if you want to remove it completely.</span>
						</div>
						<div className="mt-3 flex justify-end gap-2">
							<button type="button" onClick={() => setShowDeactivateConfirm(false)} className="h-9 rounded-[7px] border border-[#e5dfd8] px-3.5 text-[10px] font-semibold text-[#39332e] hover:bg-[#f8f5f1]">Keep active</button>
							<button type="button" disabled={isSavingCategory} onClick={async () => { if (await updateCategoryStatus(dialog.category, false)) { setDraft((current) => ({ ...current, isActive: false })); setShowDeactivateConfirm(false); setDialog(null); } }} className="h-9 rounded-[7px] bg-[#b9271f] px-3.5 text-[10px] font-semibold text-white hover:bg-[#a9211a] disabled:opacity-60">{isSavingCategory ? "Updating…" : "Deactivate category"}</button>
						</div>
					</section>
				</div>
			)}
			{removalTarget && (
				<div className="fixed inset-0 z-[80] grid place-items-center bg-[#171817]/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setRemovalTarget(null)}>
					<section role="alertdialog" aria-modal="true" aria-labelledby="remove-dish-title" aria-describedby="remove-dish-description" className="w-full max-w-[424px] rounded-[11px] border border-[#e5dfd8] bg-white p-5 shadow-[0_18px_50px_rgba(30,27,24,0.24)]">
						<h2 id="remove-dish-title" className="text-[16px] font-bold text-[#211e1b]">Remove {removalTarget.name} from the menu?</h2>
						<div id="remove-dish-description" className="mt-3 space-y-2.5">
							<label className={`block cursor-pointer rounded-[9px] border p-3 ${removalChoice === "deactivate" ? "border-[#625b53] ring-1 ring-[#625b53]" : "border-[#eee9e2]"}`}>
								<span className="flex items-center gap-2"><input type="radio" name="dish-removal-choice" value="deactivate" checked={removalChoice === "deactivate"} onChange={() => setRemovalChoice("deactivate")} className="h-4 w-4 accent-[#c7470a]" /><span className="text-[11px] font-semibold">Deactivate</span><span className="rounded-full bg-[#f1eee9] px-2 py-0.5 text-[8px] font-semibold text-[#625b53]">Recommended</span></span>
								<span className="ml-6 mt-1 block text-[10px] leading-[16px] text-[#625b53]">Hidden from the POS at both branches. Past bills and reports keep it, and you can turn it back on.</span>
							</label>
							<label className={`block rounded-[9px] border p-3 ${Number(removalTarget.pastBills || 0) > 0 || Number(removalTarget.soldToday || 0) > 0 ? "cursor-not-allowed border-[#eee9e2] text-[#aaa49b]" : `cursor-pointer ${removalChoice === "delete" ? "border-[#625b53] ring-1 ring-[#625b53]" : "border-[#eee9e2]"}`}`}>
								<span className="flex items-center gap-2"><input type="radio" name="dish-removal-choice" value="delete" checked={removalChoice === "delete"} disabled={Number(removalTarget.pastBills || 0) > 0 || Number(removalTarget.soldToday || 0) > 0} onChange={() => setRemovalChoice("delete")} className="h-4 w-4 accent-[#c7470a] disabled:accent-[#d8d2c8]" /><span className="text-[11px] font-semibold">Delete permanently</span></span>
								<span className="ml-6 mt-1 block text-[10px] leading-[16px]">{Number(removalTarget.pastBills || 0) > 0 || Number(removalTarget.soldToday || 0) > 0 ? `Not possible: this dish appears on ${removalTarget.pastBills || Math.max(1, removalTarget.soldToday)} past bills. Only dishes that were never sold can be deleted.` : "Permanently removes this dish. This cannot be undone."}</span>
							</label>
						</div>
						<p className="mt-3 text-[10px] leading-4 text-[#766e66]">Only need it off for today? Mark it Sold out in Availability instead.</p>
						<div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => setRemovalTarget(null)} className="h-9 rounded-[7px] border border-[#e5dfd8] px-3.5 text-[10px] font-semibold hover:bg-[#f8f5f1]">Cancel</button><button type="button" onClick={confirmDishRemoval} className="h-9 rounded-[7px] bg-[#b9271f] px-3.5 text-[10px] font-semibold text-white hover:bg-[#a9211a]">{removalChoice === "delete" ? "Delete permanently" : "Deactivate dish"}</button></div>
					</section>
				</div>
			)}
			{dishToast && <div role="status" className="fixed bottom-5 left-1/2 z-[70] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-[9px] bg-[#201e1b] px-4 py-3 text-[10px] font-medium text-white shadow-[0_10px_30px_rgba(30,27,24,0.3)]"><span aria-hidden="true" className="text-[#82c99c]">✓</span><span>{dishToast.message}</span><button type="button" onClick={() => { const dish = allDishes.find((item) => item.name === dishToast.name) || { ...dishToast, ...editingDish }; const category = categories.find((item) => item.name === dish.category) || dishToast.category; openDishDetail(dish, category); setDishToast(""); }} className="ml-1 shrink-0 font-semibold underline underline-offset-2">View dish</button><button type="button" aria-label="Dismiss notification" onClick={() => setDishToast("")} className="ml-1 text-[16px] leading-none text-white/70 hover:text-white">×</button></div>}
		</section>
	);
}

export default Categories;
